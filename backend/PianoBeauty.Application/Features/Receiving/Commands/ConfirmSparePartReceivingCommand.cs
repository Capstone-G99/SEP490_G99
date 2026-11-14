using System.Text.RegularExpressions;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving.Commands;

/// <summary>
/// UC-SPARE-1 — Finalises a receiving record whose PO contains only SparePart items.
/// Unlike Instrument receiving (Inspect), this command:
///
///   - Does NOT require SerialNumber or Instrument materialisation.
///   - Directly increments SparePart.StockQuantity via AdjustStockAsync.
///   - All SparePart items in the Batch must have been fully received (no partial).
///   - Creates no Instrument rows.
///
/// Preconditions:
///   - ReceivingRecord must exist (404 if missing).
///   - All SparePart items must have actual received quantity ≥ ordered quantity.
///   - Record status must be Draft / Inspecting / AwaitingManager (409 otherwise).
/// </summary>
public sealed record ConfirmSparePartReceivingCommand(long ReceivingRecordId)
    : IRequest<Result<ConfirmSparePartReceivingResultDto>>;

/// <summary>
/// Result returned after successfully confirming SparePart receiving.
/// </summary>
public sealed class ConfirmSparePartReceivingResultDto
{
    public long ReceivingRecordId { get; init; }
    public string ReceivingCode { get; init; } = null!;
    public string Status { get; init; } = null!;
    public IReadOnlyList<SparePartStockUpdateDto> UpdatedParts { get; init; } = [];
    public DateTime CompletedAt { get; init; }
}

public sealed class SparePartStockUpdateDto
{
    public long SparePartId { get; init; }
    public string PartCode { get; init; } = null!;
    public string PartName { get; init; } = null!;
    public int OrderedQuantity { get; init; }
    public int ReceivedQuantity { get; init; }
    public int NewStockQuantity { get; init; }
}

public sealed class ConfirmSparePartReceivingCommandHandler
    : IRequestHandler<ConfirmSparePartReceivingCommand, Result<ConfirmSparePartReceivingResultDto>>
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public ConfirmSparePartReceivingCommandHandler(
        IUnitOfWork uow,
        ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    public async Task<Result<ConfirmSparePartReceivingResultDto>> Handle(
        ConfirmSparePartReceivingCommand request,
        CancellationToken cancellationToken)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.UserId is null)
            return Result<ConfirmSparePartReceivingResultDto>.Failure("Chưa đăng nhập", 401);

        var record = await _uow.ReceivingRecords.GetByIdWithDetailsAsync(
            request.ReceivingRecordId, cancellationToken);
        if (record is null)
            return Result<ConfirmSparePartReceivingResultDto>.Failure("Không tìm thấy phiếu nhập", 404);

        if (!string.Equals(record.Status, "Draft", StringComparison.Ordinal) &&
            !string.Equals(record.Status, "Inspecting", StringComparison.Ordinal) &&
            !string.Equals(record.Status, "AwaitingManager", StringComparison.Ordinal) &&
            !PianoBeauty.Domain.ReceivingRecordStatus.IsPendingPlacement(record.Status))
        {
            return Result<ConfirmSparePartReceivingResultDto>.Failure(
                "Phiếu nhập đã được xử lý trước đó", 409);
        }

        // Load batch with SparePart items
        if (!record.BatchId.HasValue)
            return Result<ConfirmSparePartReceivingResultDto>.Failure(
                "Phiếu nhập này không liên kết với đơn đặt hàng nào", 400);

        var batch = await _uow.Batches.GetByIdWithInstrumentsAsync(record.BatchId.Value);
        if (batch is null)
            return Result<ConfirmSparePartReceivingResultDto>.Failure("Không tìm thấy đơn đặt hàng", 404);

        var sparePartItems = batch.BatchItems
            .Where(bi => bi.IsSparePart)
            .ToList();

        if (sparePartItems.Count == 0)
            return Result<ConfirmSparePartReceivingResultDto>.Failure(
                "Đơn đặt hàng không chứa linh kiện nào", 400);

        // Validate all SparePart items are fully received
        var comparisons = PianoBeauty.Application.Features.Receiving.Queries
            .GetReceivingRecordByIdQueryHandler.BuildQuantityComparisons(record);

        var sparePartComparisons = comparisons
            .Where(c => c.BatchItemId.HasValue &&
                        sparePartItems.Any(sp => sp.BatchItemId == c.BatchItemId))
            .ToList();

        var notFullyReceived = sparePartComparisons
            .Where(c => c.Difference < 0)
            .ToList();
        if (notFullyReceived.Count > 0)
        {
            var names = string.Join(", ", notFullyReceived.Select(c => c.ModelName ?? c.InstrumentName));
            return Result<ConfirmSparePartReceivingResultDto>.Failure(
                $"Linh kiện chưa nhận đủ: {names}", 400);
        }

        // Build spare part IDs
        var sparePartIds = sparePartItems
            .Select(bi => bi.SparePartId)
            .Where(id => id.HasValue)
            .Select(id => id!.Value)
            .Distinct().ToList();

        // Load SpareParts
        var spareParts = new Dictionary<long, PianoBeauty.Domain.Entities.SparePart>();
        foreach (var id in sparePartIds.Distinct())
        {
            var part = await _uow.SpareParts.GetByIdAsync(id, cancellationToken);
            if (part is null) return Result<ConfirmSparePartReceivingResultDto>.Failure("Linh kiện trong PO không còn tồn tại", 409);
            spareParts[id] = part;
        }

        var updatedParts = new List<SparePartStockUpdateDto>();

        // Nếu phiếu còn nhạc cụ chưa vào kho → linh kiện cũng được cộng tồn kho
        // khi nhân viên kho hoàn thành phiếu xếp kho (tránh cộng trùng ở PO hỗn hợp).
        var hasInstrumentsAwaitingPlacement = record.Instruments
            .Any(i => !i.MaterialisedInstrumentId.HasValue);

        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            var now = DateTime.UtcNow;

            foreach (var comparison in sparePartComparisons)
            {
                var batchItem = sparePartItems.FirstOrDefault(bi => bi.BatchItemId == comparison.BatchItemId);
                if (batchItem?.SparePartId is null) continue;
                if (!spareParts.TryGetValue(batchItem.SparePartId.Value, out var sparePart)) continue;

                var receivedQty = comparison.ActualQuantity;
                var newStock = sparePart.StockQuantity + receivedQty;
                if (!hasInstrumentsAwaitingPlacement)
                {
                    sparePart.StockQuantity = newStock;
                }

                var entryLocationId = record.QuantityEntries
                    .Where(qe => qe.BatchItemId == comparison.BatchItemId && qe.LocationId.HasValue)
                    .OrderByDescending(qe => qe.CreatedAt)
                    .Select(qe => qe.LocationId)
                    .FirstOrDefault();

                if (!entryLocationId.HasValue)
                {
                    entryLocationId = record.QuantityEntries
                        .Where(qe => qe.LocationId.HasValue)
                        .OrderByDescending(qe => qe.CreatedAt)
                        .Select(qe => qe.LocationId)
                        .FirstOrDefault();
                }

                if (entryLocationId.HasValue)
                {
                    sparePart.LocationId = entryLocationId.Value;
                }

                sparePart.UpdatedAt = now;
                await _uow.SpareParts.UpdateAsync(sparePart, ct);

                updatedParts.Add(new SparePartStockUpdateDto
                {
                    SparePartId = sparePart.SparePartId,
                    PartCode = sparePart.PartCode,
                    PartName = sparePart.PartName,
                    OrderedQuantity = comparison.OrderedQuantity,
                    ReceivedQuantity = receivedQty,
                    NewStockQuantity = newStock
                });
            }

            // Xử lý các linh kiện ngoài PO (nếu có thùng thừa/ngoài PO được nhận)
            if (!hasInstrumentsAwaitingPlacement)
            {
                await _uow.RecordSparePartLotsAsync(record, ct);
            }
            var allParts = await _uow.SpareParts.GetAllAsync(cancellationToken: ct);
            var allPartsList = (allParts ?? Enumerable.Empty<SparePart>()).ToList();
            var outsidePoPartEntries = (record.QuantityEntries != null ? record.QuantityEntries : Enumerable.Empty<ReceivingQuantityEntry>())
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
                    if (!hasInstrumentsAwaitingPlacement)
                    {
                        matchingPart.StockQuantity += unexpEntry.Quantity;
                    }
                    if (unexpEntry.LocationId.HasValue)
                    {
                        matchingPart.LocationId = unexpEntry.LocationId.Value;
                    }
                    matchingPart.UpdatedAt = now;
                    await _uow.SpareParts.UpdateAsync(matchingPart, ct);

                    if (!updatedParts.Any(u => u.SparePartId == matchingPart.SparePartId))
                    {
                        updatedParts.Add(new SparePartStockUpdateDto
                        {
                            SparePartId = matchingPart.SparePartId,
                            PartCode = matchingPart.PartCode,
                            PartName = matchingPart.PartName,
                            OrderedQuantity = 0,
                            ReceivedQuantity = unexpEntry.Quantity,
                            NewStockQuantity = matchingPart.StockQuantity
                        });
                    }
                }
            }

            // Nếu phiếu còn nhạc cụ chưa vào kho → phiếu ở trạng thái "Chờ xếp kho":
            // đàn sẽ vào kho khi nhân viên kho hoàn thành phiếu xếp kho và Owner
            // xác nhận nhập kho thành công. PO batch chưa được đóng.
            record.Status = hasInstrumentsAwaitingPlacement
                ? PianoBeauty.Domain.ReceivingRecordStatus.PendingPlacement
                : "Completed";
            record.UpdatedAt = now;
            await _uow.ReceivingRecords.UpdateAsync(record, ct);

            if (!hasInstrumentsAwaitingPlacement)
            {
                await PurchaseOrderReceivingStatus.CompleteAsync(_uow, record);
            }

            await _uow.SaveChangesAsync(ct);
        }, cancellationToken);

        return Result<ConfirmSparePartReceivingResultDto>.Success(new ConfirmSparePartReceivingResultDto
        {
            ReceivingRecordId = record.ReceivingRecordId,
            ReceivingCode = record.ReceivingCode,
            Status = record.Status,
            UpdatedParts = updatedParts,
            CompletedAt = DateTime.UtcNow
        });
    }
}
