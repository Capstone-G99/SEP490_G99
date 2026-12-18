using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving.PlacementTasks;

/// <summary>
/// Logic ghi nhận đàn vào tồn kho sau khi kiểm nhận (UC-59).
///
/// Với mỗi dòng nhạc cụ "đạt" của một phiếu nhập, hàm này tạo:
///   - 1 dòng <see cref="Instrument"/> với <c>InventoryNumber = INS-{yyyyMMdd}-{seq:D4}</c>
///     (sequence sinh ở server), gắn vị trí đích và giá nhập đã quy vết về PO;
///   - 1 dòng <see cref="InventoryTransaction"/> loại <c>Receipt</c> (append-only theo AGENT.md §4);
///   - cập nhật dòng <see cref="ReceivingInstrument"/>: <c>MaterialisedInstrumentId</c>,
///     <c>InspectionResult = "Passed"</c>, giá nhập và trạng thái vô hiệu sửa chữa.
///
/// Lưu ý về transaction: hàm này KHÔNG tự mở transaction. Nó phải được gọi bên
/// trong <see cref="IUnitOfWork.ExecuteInTransactionAsync"/> vì provider MySQL bật
/// <c>EnableRetryOnFailure</c> (AGENT.md §4) — mọi truy vấn phát sinh trong lúc
/// transaction đang mở đều phải nằm trong execution strategy.
/// </summary>
public static class ReceivingMaterialisation
{
    /// <summary>
    /// Materialize các dòng nhạc cụ đã đạt thành <see cref="Instrument"/> + ledger <c>Receipt</c>.
    /// </summary>
    /// <param name="uow">Unit of work hiện tại (đang nằm trong transaction).</param>
    /// <param name="record">Phiếu nhập cha của các dòng.</param>
    /// <param name="passedLines">Các dòng nhạc cụ cần materialize (verdict Passed).</param>
    /// <param name="performedByUserId">Người thực hiện ghi nhận kho (ghi vào ledger).</param>
    /// <param name="cancellationToken">Token hủy từ pipeline.</param>
    public static async Task MaterialiseAsync(
        IUnitOfWork uow,
        ReceivingRecord record,
        IReadOnlyList<ReceivingInstrument> passedLines,
        long performedByUserId,
        CancellationToken cancellationToken = default)
    {
        if (passedLines.Count == 0)
        {
            return;
        }

        var targetIds = passedLines
            .Select(line => line.LocationId)
            .OfType<long>()
            .OrderBy(id => id)
            .ToList();
        if (targetIds.Count != targetIds.Distinct().Count())
        {
            throw new PianoBeauty.Domain.BusinessRuleException("Mỗi ô lưu kho chỉ được xếp một cây đàn.");
        }

        foreach (var id in targetIds)
        {
            await uow.WarehouseLocations.GetByIdForUpdateAsync(id, cancellationToken);
        }

        if (targetIds.Count > 0 && (await uow.Instruments.GetOccupiedLocationIdsAsync(targetIds, cancellationToken: cancellationToken))?.Count > 0)
        {
            throw new PianoBeauty.Domain.BusinessRuleException("Một ô đích đang có đàn hoặc đang giữ chỗ. Vui lòng chọn ô khác.");
        }

        var now = DateTime.UtcNow;
        var todayCount = await uow.Instruments.CountForDateAsync(
            DateOnly.FromDateTime(now), cancellationToken);
        var nextSeq = todayCount;

        // Điều kiện gốc của từng đàn đã materialize trước đó (dùng để so khớp điều kiện PO).
        var sourceRecords = record.BatchId.HasValue
            ? await uow.ReceivingRecords.GetByBatchIdAsync(record.BatchId.Value, cancellationToken)
            : Array.Empty<ReceivingRecord>();

        var originalConditions = (sourceRecords ?? Array.Empty<ReceivingRecord>())
            .SelectMany(r => r.Instruments)
            .Where(i => i.MaterialisedInstrumentId.HasValue)
            .GroupBy(i => i.MaterialisedInstrumentId!.Value)
            .ToDictionary(g => g.Key, g => g.First().Condition);
        var materialisedIds = originalConditions.Keys.ToHashSet();

        // Đếm số đàn đã nhập theo (model, điều kiện PO) để nhận diện hàng "nhập dư PO"
        // (giá nhập = 0) — cùng quy tắc với luồng kiểm hàng truyền thống.
        var alreadyReceived = (await uow.Instruments.GetAllAsync() ?? Array.Empty<Instrument>())
            .Where(i => materialisedIds.Contains(i.InstrumentId) && !i.IsSurplus)
            .GroupBy(i => (
                i.ModelId,
                NormalizePoCondition(originalConditions.GetValueOrDefault(i.InstrumentId) ?? i.Condition)))
            .ToDictionary(g => g.Key, g => g.Count());

        foreach (var line in passedLines)
        {
            nextSeq++;
            var inventoryNumber = $"INS-{now:yyyyMMdd}-{nextSeq:D4}";

            var targetLocationId = line.LocationId;

            var isUsed = (!string.IsNullOrWhiteSpace(line.Condition) &&
                !string.Equals(line.Condition.Trim(), "New", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(line.Condition.Trim(), "Mới", StringComparison.OrdinalIgnoreCase)) ||
                line.IsRepairable.HasValue;

            var isUnrepairable = isUsed && (line.IsRepairable == false ||
                string.Equals(line.Condition?.Trim(), "Unrepairable", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(line.Condition?.Trim(), "Không thể sửa chữa", StringComparison.OrdinalIgnoreCase));

            var normalizedCondition = PianoBeauty.Domain.InventoryLifecycle.NormalizeCondition(line.Condition);
            var targetCondition = isUnrepairable ? "Unrepairable" : normalizedCondition;
            var poCondition = isUnrepairable ? "Used" : normalizedCondition;

            var key = (line.ModelId, poCondition);
            var poItems = record.Batch?.BatchItems
                .Where(i => !i.IsSparePart && i.ModelId == line.ModelId
                && (PianoBeauty.Domain.InventoryLifecycle.NormalizeCondition(i.Condition) == targetCondition
                    || PianoBeauty.Domain.InventoryLifecycle.NormalizeCondition(i.Condition) == poCondition))
                        .ToList();

            // Phiếu nhập không gắn PO (luồng hóa đơn thương mại) không có bảng giá
            // PO để đối chiếu: giữ nguyên giá nhập đã khai trên dòng và không đánh
            // dấu "nhập dư PO" (nếu không mọi cây đàn sẽ bị gán giá 0).
            var hasPoPricing = poItems is { Count: > 0 };
            var orderedQuantity = hasPoPricing ? poItems!.Sum(i => i.Quantity) : 0;
            var receivedCount = alreadyReceived.GetValueOrDefault(key);
            var isSurplus = hasPoPricing && receivedCount >= orderedQuantity;
            var price = isSurplus
                ? 0
                : (hasPoPricing ? poItems!.FirstOrDefault()?.ProposedPurchasePrice ?? 0 : line.PurchasePrice);
            alreadyReceived[key] = receivedCount + 1;
            line.PurchasePrice = price;
            line.CurrentCostPrice = price;
            if (isUnrepairable)
            {
                line.Condition = "Unrepairable";
            }
            if (isSurplus)
            {
                line.Notes = string.IsNullOrWhiteSpace(line.Notes)
                    ? "Nhập dư PO: giá nhập 0 VNĐ"
                    : $"{line.Notes}\nNhập dư PO: giá nhập 0 VNĐ";
            }

            var instrument = new Instrument
            {
                InventoryNumber = inventoryNumber,
                InstrumentTypeId = line.InstrumentTypeId,
                ModelId = line.ModelId,
                SerialNumber = line.SerialNumber,
                Condition = isUnrepairable ? "Unrepairable" : (line.Condition ?? "New"),
                PurchasePrice = price,
                CurrentCostPrice = price,
                IsSurplus = isSurplus,
                IsUnrepairableReported = isUnrepairable,
                UnrepairableReportedBy = record.AssignedTechnicianId ?? performedByUserId,
                ReceivedAt = record.ReceivedDate,
                Status = isUnrepairable ? "PendingDisposal" : (isUsed ? "Out-for-repair" : "Available"),
                LocationId = targetLocationId,
                Year = line.Year,
                Origin = line.Origin,
                Notes = line.Notes
            };
            var created = await uow.Instruments.AddAsync(instrument, cancellationToken);

            var transaction = new InventoryTransaction
            {
                InstrumentId = created.InstrumentId,
                TransactionType = "Receipt",
                FromLocationId = null,
                ToLocationId = targetLocationId,
                ReferenceType = "ReceivingRecord",
                ReferenceId = record.ReceivingRecordId,
                PerformedBy = performedByUserId,
                TransactionDate = now,
                Notes = $"Receipt from receiving record {record.ReceivingCode}"
            };
            await uow.InventoryTransactions.AddAsync(transaction, cancellationToken);

            line.MaterialisedInstrumentId = created.InstrumentId;
            line.MaterialisedInstrument = created;
            line.InspectionResult = "Passed";
            await uow.ReceivingInstruments.UpdateAsync(line, cancellationToken);
        }
    }

    /// <summary>
    /// Chuẩn hoá điều kiện PO: điều kiện "không thể sửa chữa" được gộp về "Used"
    /// vì PO không bao giờ đặt hàng đàn không thể sửa chữa.
    /// </summary>
    private static string NormalizePoCondition(string? cond)
    {
        var normalized = PianoBeauty.Domain.InventoryLifecycle.NormalizeCondition(cond);
        return normalized == "Unrepairable" ? "Used" : normalized;
    }
}
