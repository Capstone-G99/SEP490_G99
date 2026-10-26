using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving.Commands;

/// <summary>
/// Finalises a <c>ReceivingRecord</c> by recording one <c>ReceivingInspection</c>
/// header and updating every <c>ReceivingInstrument</c> line with a final
/// <c>Passed</c> / <c>Failed</c> verdict. Materialises <c>Instrument</c> rows
/// (and <c>InventoryTransaction(Receipt)</c> entries — see
/// <c>AGENT.md</c> §4 append-only rule) for every line that passes, all inside
/// a single DB transaction. Resolves the parent record to <c>Completed</c>
/// when all lines pass, otherwise to <c>Discrepancy</c>.
/// </summary>
public record InspectReceivingRecordCommand(
    long ReceivingRecordId,
    InspectReceivingRecordDto Dto) : IRequest<Result<ReceivingRecordDto>>;

public class InspectReceivingRecordCommandHandler
    : IRequestHandler<InspectReceivingRecordCommand, Result<ReceivingRecordDto>>
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public InspectReceivingRecordCommandHandler(
        IUnitOfWork uow,
        ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    /// <summary>
    /// Thực hiện kiểm tra cuối cùng theo UC-59 trong specs/features.md.
    ///   - Rule: Phiếu nhập phải tồn tại → 404 nếu thiếu.
    ///   - Rule: Phiếu phải còn <c>Draft</c> → 409 nếu đã inspect/complete/cancelled.
    ///   - Rule: Phải có ít nhất 1 dòng nhạc cụ → 400 nếu rỗng.
    ///   - Rule: Mọi dòng trong record phải có verdict <c>Passed</c> hoặc <c>Failed</c>;
    ///     thiếu verdict → 400.
    ///   - Rule: Nếu 1 dòng <c>Passed</c> nhưng đã có <c>MaterialisedInstrumentId</c>
    ///     (double-inspect) → 409 để tránh duplicate Instrument.
    ///   - Rule: Nếu 1 dòng <c>Passed</c> nhưng serial đã tồn tại trong Instrument khác
    ///     → 409 (data integrity).
    ///   - Side-effect: với mỗi dòng <c>Passed</c>, tạo 1 <c>Instrument</c> với
    ///     <c>InventoryNumber = INS-{yyyyMMdd}-{seq:D4}</c> (server-side sequence)
    ///     + 1 <c>InventoryTransaction(TransactionType=Receipt, ToWarehouseId=record.WarehouseId,
    ///     ReferenceType=ReceivingRecord, ReferenceId=record.Id)</c> theo
    ///     <c>AGENT.md</c> §4 (append-only).
    ///   - Side-effect: tạo 1 <c>ReceivingInspection</c> header với
    ///     <c>InspectorId = currentUserId</c>.
    ///   - Side-effect: cập nhật <c>ReceivingRecord.Status</c> thành
    ///     <c>Completed</c> nếu tất cả Passed, <c>Discrepancy</c> nếu có ≥1 Failed.
    ///   - Toàn bộ DB writes nằm trong 1 transaction; bất kỳ lỗi nào → rollback,
    ///     phiếu vẫn <c>Draft</c>.
    /// Trả 200 với DTO phiếu đã cập nhật (kèm LatestInspection + lines mới nhất).
    /// </summary>
    public async Task<Result<ReceivingRecordDto>> Handle(
        InspectReceivingRecordCommand request,
        CancellationToken cancellationToken = default)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.UserId is null)
        {
            return Result<ReceivingRecordDto>.Failure("Chưa đăng nhập", 401);
        }

        if (!await _uow.ReceivingInspections.UserExistsAsync(
                _currentUser.UserId.Value, cancellationToken))
        {
            return Result<ReceivingRecordDto>.Failure(
                "Tài khoản inspector không tồn tại hoặc đã bị vô hiệu hoá", 404);
        }

        var record = await _uow.ReceivingRecords.GetByIdWithDetailsAsync(
            request.ReceivingRecordId, cancellationToken);
        if (record is null)
        {
            return Result<ReceivingRecordDto>.Failure("Không tìm thấy phiếu nhập", 404);
        }

        if (!string.Equals(record.Status, "Draft", StringComparison.Ordinal) &&
            !string.Equals(record.Status, "Inspecting", StringComparison.Ordinal) &&
            !string.Equals(record.Status, "AwaitingManager", StringComparison.Ordinal))
        {
            return Result<ReceivingRecordDto>.Failure(
                "Phiếu nhập đã được kiểm tra trước đó", 409);
        }

        var lines = record.Instruments
            .OrderBy(i => i.ReceivingInstrumentId)
            .ToList();
        if (lines.Count == 0)
        {
            return Result<ReceivingRecordDto>.Failure(
                "Phiếu nhập chưa có dòng nhạc cụ nào", 400);
        }

        var lineById = lines.ToDictionary(l => l.ReceivingInstrumentId);
        var results = request.Dto.LineResults ?? Array.Empty<ReceivingLineInspectionItemDto>();
        if (results.Count == 0)
        {
            return Result<ReceivingRecordDto>.Failure(
                "Cần cung cấp verdict cho từng dòng nhạc cụ", 400);
        }

        foreach (var r in results)
        {
            if (!lineById.TryGetValue(r.ReceivingInstrumentId, out var line))
            {
                return Result<ReceivingRecordDto>.Failure(
                    $"Dòng {r.ReceivingInstrumentId} không thuộc phiếu nhập này", 404);
            }
            if (!string.Equals(r.Result, "Passed", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(r.Result, "Failed", StringComparison.OrdinalIgnoreCase))
            {
                return Result<ReceivingRecordDto>.Failure(
                    $"Verdict dòng {r.ReceivingInstrumentId} phải là Passed hoặc Failed", 400);
            }
        }

        if (lines.Any(l => !results.Any(r =>
                r.ReceivingInstrumentId == l.ReceivingInstrumentId)))
        {
            return Result<ReceivingRecordDto>.Failure(
                "Mọi dòng nhạc cụ trong phiếu phải có verdict", 400);
        }

        var verdictByLine = results.ToDictionary(
            r => r.ReceivingInstrumentId,
            r => new
            {
                Result = r.Result.Trim(),
                r.DiscrepancyReason
            });

        var passedLines = new List<ReceivingInstrument>();
        foreach (var l in lines)
        {
            var v = verdictByLine[l.ReceivingInstrumentId];
            if (!string.Equals(v.Result, "Passed", StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }
            if (l.MaterialisedInstrumentId.HasValue)
            {
                return Result<ReceivingRecordDto>.Failure(
                    $"Dòng {l.ReceivingInstrumentId} đã được materialize trước đó", 409);
            }
            if (!string.IsNullOrWhiteSpace(l.SerialNumber) &&
                await _uow.Instruments.ExistsBySerialNumberAsync(
                    l.SerialNumber, cancellationToken: cancellationToken))
            {
                return Result<ReceivingRecordDto>.Failure(
                    $"Số serial '{l.SerialNumber}' đã tồn tại trong kho", 409);
            }
            passedLines.Add(l);
        }

        var duplicatedLocation = passedLines
            .Where(line => line.LocationId.HasValue)
            .GroupBy(line => line.LocationId!.Value)
            .FirstOrDefault(group => group.Count() > 1);
        if (duplicatedLocation is not null)
        {
            return Result<ReceivingRecordDto>.Failure(
                $"Ô lưu kho {duplicatedLocation.Key} đang được chọn cho nhiều cây đàn. Mỗi ô chỉ chứa một cây đàn", 409);
        }

        var targetLocationIds = passedLines
            .Where(line => line.LocationId.HasValue)
            .Select(line => line.LocationId!.Value)
            .ToArray();
        if (targetLocationIds.Length > 0)
        {
            var activeLocations = await _uow.WarehouseLocations.GetByStatusAsync(true);
            if (activeLocations is not null)
            {
                var activeInstrumentLocations = activeLocations
                    .Where(location => string.Equals(location.LocationType, "INSTRUMENT", StringComparison.OrdinalIgnoreCase))
                    .Select(location => location.LocationId)
                    .ToHashSet();
                var invalidLocationId = targetLocationIds.FirstOrDefault(id => !activeInstrumentLocations.Contains(id));
                if (invalidLocationId > 0)
                {
                    return Result<ReceivingRecordDto>.Failure(
                        $"Ô lưu kho {invalidLocationId} không hợp lệ hoặc đã bị xóa", 409);
                }
            }

            var occupiedLocationIds = await _uow.Instruments.GetOccupiedLocationIdsAsync(
                targetLocationIds, cancellationToken: cancellationToken)
                ?? new HashSet<long>();
            if (occupiedLocationIds.Count > 0)
            {
                return Result<ReceivingRecordDto>.Failure(
                    $"Các ô {string.Join(", ", occupiedLocationIds.OrderBy(id => id))} đã có đàn. Mỗi ô chỉ chứa một cây đàn", 409);
            }
        }

        // The provider runs with EnableRetryOnFailure (AGENT.md §4), so the whole
        // unit of work — the CountForDateAsync read included — has to run inside
        // IUnitOfWork.ExecuteInTransactionAsync. Opening a transaction here and
        // committing later would make EF Core reject every query issued in
        // between with "MySqlRetryingExecutionStrategy does not support
        // user-initiated transactions".
        ReceivingInspection? inspection = null;
        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            var now = DateTime.UtcNow;
            var todayCount = await _uow.Instruments.CountForDateAsync(
                DateOnly.FromDateTime(now), ct);
            var nextSeq = todayCount;

            static string NormalizePoCondition(string? cond)
            {
                var normalized = PianoBeauty.Domain.InventoryLifecycle.NormalizeCondition(cond);
                return normalized == "Unrepairable" ? "Used" : normalized;
            }

            var createdInstruments = new Dictionary<long, Instrument>();
            var sourceRecords = record.BatchId.HasValue ? await _uow.ReceivingRecords.GetByBatchIdAsync(record.BatchId.Value, ct) : [];
            var originalConditions = (sourceRecords ?? []).SelectMany(r => r.Instruments)
                .Where(i => i.MaterialisedInstrumentId.HasValue).GroupBy(i => i.MaterialisedInstrumentId!.Value)
                .ToDictionary(g => g.Key, g => g.First().Condition);
            var alreadyReceived = (await _uow.Instruments.GetAllAsync() ?? [])
                .Where(i => i.BatchId == record.BatchId && !i.IsSurplus)
                .GroupBy(i => (i.ModelId, NormalizePoCondition(originalConditions.GetValueOrDefault(i.InstrumentId) ?? i.Condition)))
                .ToDictionary(g => g.Key, g => g.Count());
            foreach (var line in passedLines)
            {
                nextSeq++;
                var inventoryNumber = $"INS-{now:yyyyMMdd}-{nextSeq:D4}";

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
                var poItems = record.Batch?.BatchItems.Where(i => !i.IsSparePart && i.ModelId == line.ModelId
                    && (PianoBeauty.Domain.InventoryLifecycle.NormalizeCondition(i.Condition) == targetCondition
                        || PianoBeauty.Domain.InventoryLifecycle.NormalizeCondition(i.Condition) == poCondition)).ToList();
                var orderedQuantity = poItems?.Sum(i => i.Quantity) ?? 0;
                var receivedCount = alreadyReceived.GetValueOrDefault(key);
                var isSurplus = receivedCount >= orderedQuantity;
                var price = isSurplus ? 0 : (poItems?.FirstOrDefault()?.ProposedPurchasePrice ?? 0);
                alreadyReceived[key] = receivedCount + 1;
                line.PurchasePrice = price;
                line.CurrentCostPrice = price;
                if (isUnrepairable)
                {
                    line.Condition = "Unrepairable";
                }
                if (isSurplus) line.Notes = string.IsNullOrWhiteSpace(line.Notes) ? "Nhập dư PO: giá nhập 0 VNĐ" : $"{line.Notes}\nNhập dư PO: giá nhập 0 VNĐ";
                var instrument = new Instrument
                {
                    InventoryNumber = inventoryNumber,
                    BatchId = record.BatchId,
                    InstrumentTypeId = line.InstrumentTypeId,
                    ModelId = line.ModelId,
                    SerialNumber = line.SerialNumber,
                    Color = line.Color,
                    Size = line.Size,
                    Condition = isUnrepairable ? "Unrepairable" : line.Condition,
                    PurchasePrice = price,
                    CurrentCostPrice = price,
                    IsSurplus = isSurplus,
                    IsUnrepairableReported = isUnrepairable,
                    UnrepairableReportedBy = record.AssignedTechnicianId ?? _currentUser.UserId,
                    ReceivedAt = record.ReceivedDate,
                    Status = isUnrepairable ? "PendingDisposal" : (isUsed ? "Out-for-repair" : "Available"),
                    LocationId = line.LocationId,
                    Year = line.Year,
                    Origin = line.Origin,
                    Notes = line.Notes
                };
                var created = await _uow.Instruments.AddAsync(instrument, ct);

                var transaction = new InventoryTransaction
                {
                    InstrumentId = created.InstrumentId,
                    TransactionType = "Receipt",
                    FromLocationId = null,
                    ToLocationId = line.LocationId,
                    ReferenceType = "ReceivingRecord",
                    ReferenceId = record.ReceivingRecordId,
                    PerformedBy = _currentUser.UserId.Value,
                    TransactionDate = now,
                    Notes = $"Receipt from receiving record {record.ReceivingCode}"
                };
                await _uow.InventoryTransactions.AddAsync(transaction, ct);

                line.MaterialisedInstrumentId = created.InstrumentId;
                line.MaterialisedInstrument = created;
                line.InspectionResult = "Passed";
                if (line.DiscrepancyReason is null)
                {
                    line.DiscrepancyReason = null;
                }
                await _uow.ReceivingInstruments.UpdateAsync(line, ct);

                createdInstruments[line.ReceivingInstrumentId] = created;
            }

            foreach (var line in lines)
            {
                if (createdInstruments.ContainsKey(line.ReceivingInstrumentId))
                {
                    continue;
                }
                var v = verdictByLine[line.ReceivingInstrumentId];
                line.InspectionResult = "Failed";
                line.DiscrepancyReason = string.IsNullOrWhiteSpace(v.DiscrepancyReason)
                    ? "Không đạt kiểm tra"
                    : v.DiscrepancyReason.Trim();
                await _uow.ReceivingInstruments.UpdateAsync(line, ct);
            }

            var spareItems = record.Batch?.BatchItems.Where(i => i.IsSparePart && i.SparePartId.HasValue).ToList() ?? [];
            foreach (var item in spareItems)
            {
                var quantity = record.QuantityEntries.Where(e => e.BatchItemId == item.BatchItemId).Sum(e => e.Quantity);
                if (quantity == 0) continue;
                var part = await _uow.SpareParts.GetByIdAsync(item.SparePartId!.Value, ct)
                    ?? throw new PianoBeauty.Domain.BusinessRuleException("Linh kiện trong PO không còn tồn tại");
                part.StockQuantity += quantity; part.UpdatedAt = now;
                await _uow.SpareParts.UpdateAsync(part, ct);
            }

            // Cập nhật tồn kho cho các linh kiện ngoài PO (nếu có)
            var outsidePoPartEntries = new List<ReceivingQuantityEntry>();
            if (_uow.SpareParts != null)
            {
                var allParts = await _uow.SpareParts.GetAllAsync(cancellationToken: ct);
                var allPartsList = (allParts ?? Enumerable.Empty<SparePart>()).ToList();
                outsidePoPartEntries = (record.QuantityEntries != null ? record.QuantityEntries : Enumerable.Empty<ReceivingQuantityEntry>())
                    .Where(qe => !qe.BatchItemId.HasValue && (
                        (qe.Notes != null && (qe.Notes.Contains("linh kiện", StringComparison.OrdinalIgnoreCase) || qe.Notes.Contains("spare part", StringComparison.OrdinalIgnoreCase))) ||
                        (qe.InstrumentName != null && allPartsList.Any(p => string.Equals(p.PartName, qe.InstrumentName, StringComparison.OrdinalIgnoreCase) || string.Equals(p.PartCode, qe.InstrumentName, StringComparison.OrdinalIgnoreCase)))
                    ))
                    .ToList();

                foreach (var unexpEntry in outsidePoPartEntries)
                {
                    var matchingPart = allPartsList.FirstOrDefault(p =>
                        string.Equals(p.PartName, unexpEntry.InstrumentName, StringComparison.OrdinalIgnoreCase) ||
                        string.Equals(p.PartCode, unexpEntry.InstrumentName, StringComparison.OrdinalIgnoreCase) ||
                        (unexpEntry.Notes != null && (
                            unexpEntry.Notes.Contains(p.PartName, StringComparison.OrdinalIgnoreCase) ||
                            Regex.IsMatch(unexpEntry.Notes, $@"\b{Regex.Escape(p.PartCode)}\b", RegexOptions.IgnoreCase)
                        )));

                    if (matchingPart != null)
                    {
                        matchingPart.StockQuantity += unexpEntry.Quantity;
                        if (unexpEntry.LocationId.HasValue)
                        {
                            matchingPart.LocationId = unexpEntry.LocationId.Value;
                        }
                        matchingPart.UpdatedAt = now;
                        await _uow.SpareParts.UpdateAsync(matchingPart, ct);
                    }
                }
            }

            if (spareItems.Count > 0 || outsidePoPartEntries.Count > 0)
                await _uow.RecordSparePartLotsAsync(record, ct);

            var hasFailure = lines.Any(l => l.InspectionResult == "Failed");
            inspection = new ReceivingInspection
            {
                ReceivingRecordId = record.ReceivingRecordId,
                InspectorId = _currentUser.UserId.Value,
                Result = hasFailure ? "Discrepancy" : "Passed",
                InspectionDate = now,
                DiscrepancySummary = hasFailure
                    ? (request.Dto.DiscrepancySummary?.Trim()
                       ?? string.Join("; ", lines
                           .Where(l => l.InspectionResult == "Failed")
                           .Select(l => $"#{l.ReceivingInstrumentId}:{l.DiscrepancyReason}")))
                    : null,
                Notes = request.Dto.Notes?.Trim()
            };
            await _uow.ReceivingInspections.AddAsync(inspection, ct);

            record.Status = hasFailure ? "Discrepancy" : (request.Dto.SkipBatchCompletion ? "WaitingSupplemental" : "Completed");
            record.UpdatedAt = now;
            await _uow.ReceivingRecords.UpdateAsync(record, ct);

            if (!hasFailure && !request.Dto.SkipBatchCompletion)
            {
                await PurchaseOrderReceivingStatus.CompleteAsync(_uow, record);
            }

            await _uow.SaveChangesAsync(ct);
        }, cancellationToken);

        return Result<ReceivingRecordDto>.Success(BuildDto(record, inspection, lines), 200);
    }

    private static ReceivingRecordDto BuildDto(
        ReceivingRecord r,
        ReceivingInspection? latestInspection,
        List<ReceivingInstrument> lines)
    {
        return new ReceivingRecordDto
        {
            ReceivingRecordId = r.ReceivingRecordId,
            ReceivingCode = r.ReceivingCode,
            SupplierId = r.SupplierId,
            SupplierName = r.Supplier?.SupplierName,
            BatchId = r.BatchId,
            BatchCode = r.Batch?.BatchCode,
            Notes = r.Notes,
            Status = r.Status,
            CreatedBy = r.CreatedBy,
            CreatedByUsername = r.CreatedByUser?.Username,
            AssignedTechnicianId = r.AssignedTechnicianId,
            AssignedTechnicianName = r.AssignedTechnician?.FullName,
            AssignedTechnicianUsername = r.AssignedTechnician?.Username,
            ReceivedDate = r.ReceivedDate,
            CreatedAt = r.CreatedAt,
            UpdatedAt = r.UpdatedAt,
            Instruments = lines.Select(i => new ReceivingInstrumentDto
            {
                ReceivingInstrumentId = i.ReceivingInstrumentId,
                ReceivingRecordId = i.ReceivingRecordId,
                InstrumentTypeId = i.InstrumentTypeId,
                InstrumentTypeName = i.InstrumentType?.TypeName,
                ModelId = i.ModelId,
                ModelName = i.Model?.ModelName,
                SerialNumber = i.SerialNumber,
                Color = i.Color,
                Size = i.Size,
                Condition = i.Condition,
                PurchasePrice = i.PurchasePrice,
                IsSurplus = i.MaterialisedInstrument?.IsSurplus ?? false,
                CurrentCostPrice = i.CurrentCostPrice,
                InspectionResult = i.InspectionResult,
                DiscrepancyReason = i.DiscrepancyReason,
                Notes = i.Notes,
                MaterialisedInstrumentId = i.MaterialisedInstrumentId,
                IsRepairable = i.IsRepairable,
                CreatedAt = i.CreatedAt,
                UpdatedAt = i.UpdatedAt
            }).ToList(),
            QuantityComparisons = PianoBeauty.Application.Features.Receiving.Queries.GetReceivingRecordByIdQueryHandler.BuildQuantityComparisons(r),
            LatestInspection = latestInspection is null ? null : new ReceivingInspectionDto
            {
                ReceivingInspectionId = latestInspection.ReceivingInspectionId,
                ReceivingRecordId = latestInspection.ReceivingRecordId,
                InspectorId = latestInspection.InspectorId,
                InspectorUsername = latestInspection.Inspector?.Username,
                Result = latestInspection.Result,
                InspectionDate = latestInspection.InspectionDate,
                DiscrepancySummary = latestInspection.DiscrepancySummary,
                Notes = latestInspection.Notes,
                CreatedAt = latestInspection.CreatedAt
            },
            BatchItems = r.Batch?.BatchItems
                .OrderBy(bi => bi.BatchItemId)
                .Select(bi => new ReceivingBatchItemDto
                {
                    BatchItemId = bi.BatchItemId,
                    Condition = bi.Condition,
                    InstrumentTypeId = bi.InstrumentTypeId,
                    ModelId = bi.ModelId,
                    InstrumentName = bi.InstrumentName,
                    Quantity = bi.Quantity,
                    ProposedPurchasePrice = bi.ProposedPurchasePrice,
                    SparePartId = bi.SparePartId,
                    SparePartCode = bi.SparePart != null ? bi.SparePart.PartCode : null,
                    IsSparePart = bi.IsSparePart,
                    PackageQuantity = bi.PackageQuantity,
                    QuantityPerPackage = bi.QuantityPerPackage
                })
                .ToList() ?? new List<ReceivingBatchItemDto>()
        };
    }
}

public class InspectReceivingRecordCommandValidator
    : AbstractValidator<InspectReceivingRecordCommand>
{
    public InspectReceivingRecordCommandValidator()
    {
        RuleFor(x => x.ReceivingRecordId)
            .GreaterThan(0).WithMessage("ID phiếu nhập không hợp lệ");

        RuleFor(x => x.Dto.Result)
            .NotEmpty().WithMessage("Kết quả kiểm tra không được để trống")
            .Must(v => string.Equals(v, "Passed", StringComparison.OrdinalIgnoreCase)
                    || string.Equals(v, "Failed", StringComparison.OrdinalIgnoreCase))
            .WithMessage("Kết quả kiểm tra phải là Passed hoặc Failed");

        RuleFor(x => x.Dto.DiscrepancySummary)
            .MaximumLength(2000).WithMessage("Tổng hợp sai lệch không được vượt quá 2000 ký tự");

        RuleFor(x => x.Dto.Notes)
            .MaximumLength(1000).WithMessage("Ghi chú không được vượt quá 1000 ký tự");

        RuleFor(x => x.Dto.LineResults)
            .NotNull().WithMessage("Danh sách verdict không được null");
    }
}
