using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving.PlacementTasks;

/// <summary>
/// Cập nhật tồn kho linh kiện khi hoàn tất kiểm nhận (UC-59).
///
/// Phải được gọi bên trong <see cref="IUnitOfWork.ExecuteInTransactionAsync"/>.
/// </summary>
public static class ReceivingSparePartStock
{
    /// <summary>
    /// Cộng tồn kho cho các linh kiện thuộc PO và các linh kiện ngoài PO đã ghi nhận.
    /// </summary>
    /// <param name="uow">Unit of work hiện tại (đang nằm trong transaction).</param>
    /// <param name="record">Phiếu nhập cha.</param>
    /// <param name="cancellationToken">Token hủy từ pipeline.</param>
    /// <returns>Số linh kiện đã được cộng tồn.</returns>
    public static async Task<int> ApplyAsync(
        IUnitOfWork uow,
        ReceivingRecord record,
        CancellationToken cancellationToken = default)
    {
        // SparePart repository có thể không được đăng ký trong một số unit test /
        // kịch bản không có linh kiện — bỏ qua phần cộng tồn kho linh kiện.
        if (uow.SpareParts is null)
        {
            return 0;
        }

        var now = DateTime.UtcNow;
        var updated = 0;

        // 1) Linh kiện có trong PO.
        var spareItems = record.Batch?.BatchItems
            .Where(item => item.IsSparePart && item.SparePartId.HasValue)
            .ToList() ?? new List<BatchItem>();

        var quantityEntries = record.QuantityEntries ?? new List<ReceivingQuantityEntry>();

        foreach (var item in spareItems)
        {
            var quantity = quantityEntries
                .Where(e => e.BatchItemId == item.BatchItemId)
                .Sum(e => e.Quantity);
            if (quantity == 0)
            {
                continue;
            }

            var part = await uow.SpareParts.GetByIdAsync(item.SparePartId!.Value, cancellationToken)
                ?? throw new PianoBeauty.Domain.BusinessRuleException(
                    "Linh kiện trong PO không còn tồn tại");

            part.StockQuantity += quantity;
            var locationId = quantityEntries
                .Where(entry => entry.BatchItemId == item.BatchItemId && entry.LocationId.HasValue)
                .OrderByDescending(entry => entry.CreatedAt)
                .Select(entry => entry.LocationId)
                .FirstOrDefault();
            if (locationId.HasValue)
            {
                part.LocationId = locationId.Value;
            }

            part.UpdatedAt = now;
            await uow.SpareParts.UpdateAsync(part, cancellationToken);
            updated++;
        }

        // 2) Linh kiện ngoài PO (thùng thừa / ngoài PO được nhận kèm).
        var allParts = await uow.SpareParts.GetAllAsync(cancellationToken: cancellationToken);
        var allPartsList = (allParts ?? Enumerable.Empty<SparePart>()).ToList();

        var outsidePoPartEntries = quantityEntries
            .Where(qe => !qe.BatchItemId.HasValue && (
                (qe.Notes != null && (qe.Notes.Contains("linh kiện", StringComparison.OrdinalIgnoreCase)
                    || qe.Notes.Contains("spare part", StringComparison.OrdinalIgnoreCase))) ||
                (qe.InstrumentName != null && allPartsList.Any(p =>
                    string.Equals(p.PartName, qe.InstrumentName, StringComparison.OrdinalIgnoreCase)
                    || string.Equals(p.PartCode, qe.InstrumentName, StringComparison.OrdinalIgnoreCase)))))
            .ToList();

        foreach (var unexpEntry in outsidePoPartEntries)
        {
            var matchingPart = allPartsList.FirstOrDefault(p =>
                string.Equals(p.PartName, unexpEntry.InstrumentName, StringComparison.OrdinalIgnoreCase) ||
                string.Equals(p.PartCode, unexpEntry.InstrumentName, StringComparison.OrdinalIgnoreCase) ||
                (unexpEntry.Notes != null && (
                    unexpEntry.Notes.Contains(p.PartName, StringComparison.OrdinalIgnoreCase) ||
                    Regex.IsMatch(unexpEntry.Notes, $@"\b{Regex.Escape(p.PartCode)}\b", RegexOptions.IgnoreCase))));

            if (matchingPart is null)
            {
                continue;
            }

            matchingPart.StockQuantity += unexpEntry.Quantity;
            if (unexpEntry.LocationId.HasValue)
            {
                matchingPart.LocationId = unexpEntry.LocationId.Value;
            }
            matchingPart.UpdatedAt = now;
            await uow.SpareParts.UpdateAsync(matchingPart, cancellationToken);
            updated++;
        }

        if (spareItems.Count > 0 || outsidePoPartEntries.Count > 0)
        {
            await uow.RecordSparePartLotsAsync(record, cancellationToken);
        }

        return updated;
    }
}
