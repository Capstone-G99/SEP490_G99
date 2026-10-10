using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving.Queries;

/// <summary>
/// Loads a single receiving record aggregate for the detail screen (FE6.1 / UC-56):
/// header + supplier/batch/warehouse names + all instrument lines +
/// the latest inspection verdict.
/// </summary>
public record GetReceivingRecordByIdQuery(long Id) : IRequest<Result<ReceivingRecordDto>>;

public class GetReceivingRecordByIdQueryHandler
    : IRequestHandler<GetReceivingRecordByIdQuery, Result<ReceivingRecordDto>>
{
    private readonly IReceivingRecordRepository _receivingRecords;

    public GetReceivingRecordByIdQueryHandler(IReceivingRecordRepository receivingRecords)
    {
        _receivingRecords = receivingRecords;
    }

    /// <summary>
    /// Trả về chi tiết 1 phiếu nhập theo UC-56 trong specs/features.md.
    ///   - Rule: <c>ReceivingRecord</c> phải tồn tại → 404 nếu thiếu.
    ///   - Payload gồm: header (code, supplier, batch, warehouse, status, notes),
    ///     toàn bộ dòng nhạc cụ (kèm tên loại/model + <c>MaterialisedInstrumentId</c>),
    ///     và <c>LatestInspection</c> = verdict kiểm tra mới nhất
    ///     (sắp xếp theo <c>InspectionDate</c> rồi <c>ReceivingInspectionId</c>).
    ///   - Trả 200 với DTO đầy đủ; 404 nếu không tìm thấy.
    /// </summary>
    public async Task<Result<ReceivingRecordDto>> Handle(
        GetReceivingRecordByIdQuery request,
        CancellationToken cancellationToken = default)
    {
        var record = await _receivingRecords.GetByIdWithDetailsAsync(
            request.Id, cancellationToken);
        if (record is null)
        {
            return Result<ReceivingRecordDto>.Failure("Không tìm thấy phiếu nhập", 404);
        }

        var latestInspection = record.Inspections
            .OrderByDescending(i => i.InspectionDate)
            .ThenByDescending(i => i.ReceivingInspectionId)
            .FirstOrDefault();

        return Result<ReceivingRecordDto>.Success(MapToDto(record, latestInspection));
    }

    internal static ReceivingRecordDto MapToDto(
        ReceivingRecord r,
        ReceivingInspection? latestInspection)
    {
        return new ReceivingRecordDto
        {
            ReceivingRecordId = r.ReceivingRecordId,
            ReceivingCode = r.ReceivingCode,
            SupplierId = r.SupplierId,
            SupplierName = r.Supplier?.SupplierName,
            BatchId = r.BatchId,
            BatchCode = r.Batch?.BatchCode,
            WarehouseId = r.WarehouseId,
            WarehouseName = r.Warehouse?.WarehouseName,
            Notes = r.Notes,
            Status = r.Status,
            CreatedBy = r.CreatedBy,
            CreatedByUsername = r.CreatedByUser?.Username,
            ReceivedDate = r.ReceivedDate,
            CreatedAt = r.CreatedAt,
            UpdatedAt = r.UpdatedAt,
            Instruments = r.Instruments
                .OrderBy(i => i.ReceivingInstrumentId)
                .Select(i => new ReceivingInstrumentDto
                {
                    ReceivingInstrumentId = i.ReceivingInstrumentId,
                    ReceivingRecordId = i.ReceivingRecordId,
                    InstrumentTypeId = i.InstrumentTypeId,
                    InstrumentTypeName = i.InstrumentType?.TypeName,
                    ModelId = i.ModelId,
                    ModelName = i.Model?.ModelName,
                    SerialNumber = i.SerialNumber,
                    Year = i.Year,
                    Origin = i.Origin,
                    LocationId = i.LocationId,
                    Color = i.Color,
                    Size = i.Size,
                    Condition = i.Condition,
                    PurchasePrice = i.PurchasePrice,
                    CurrentCostPrice = i.CurrentCostPrice,
                    InspectionResult = i.InspectionResult,
                    DiscrepancyReason = i.DiscrepancyReason,
                    Notes = i.Notes,
                    MaterialisedInstrumentId = i.MaterialisedInstrumentId,
                    CreatedAt = i.CreatedAt,
                    UpdatedAt = i.UpdatedAt
                })
                .ToList(),
            QuantityEntries = r.QuantityEntries
                .OrderBy(e => e.ReceivedAt)
                .ThenBy(e => e.ReceivingQuantityEntryId)
                .Select(e => new ReceivingQuantityEntryDto
                {
                    ReceivingQuantityEntryId = e.ReceivingQuantityEntryId,
                    ReceivingRecordId = e.ReceivingRecordId,
                    BatchItemId = e.BatchItemId,
                    InstrumentTypeId = e.InstrumentTypeId,
                    ModelId = e.ModelId,
                    LocationId = e.LocationId,
                    LocationCode = e.Location != null ? e.Location.LocationCode : null,
                    ModelName = e.Model?.ModelName,
                    InstrumentName = e.InstrumentName,
                    ContainerName = e.ContainerName,
                    Quantity = e.Quantity,
                    Notes = e.Notes,
                    ReceivedAt = e.ReceivedAt,
                    CreatedBy = e.CreatedBy,
                    CreatedByUsername = e.CreatedByUser?.Username,
                    CreatedAt = e.CreatedAt
                })
                .ToList(),
            QuantityComparisons = BuildQuantityComparisons(r),
            LatestInspection = latestInspection is null
                ? null
                : new ReceivingInspectionDto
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
                    IsSparePart = bi.IsSparePart
                })
                .ToList() ?? new List<ReceivingBatchItemDto>()
        };
    }

    internal static IReadOnlyList<ReceivingQuantityComparisonDto> BuildQuantityComparisons(ReceivingRecord record)
    {
        var orderedItems = record.Batch?.BatchItems
            .OrderBy(item => item.BatchItemId)
            .ToList() ?? [];
        var usesQuantityEntries = record.QuantityEntries.Count > 0;

        var orderedComparisons = orderedItems.Select(orderedItem =>
        {
            var actualItem = record.Instruments.FirstOrDefault(item =>
                item.InstrumentTypeId == orderedItem.InstrumentTypeId && item.ModelId == orderedItem.ModelId);
            var orderedQuantity = orderedItem.Quantity;
            var entriesForItem = record.QuantityEntries
                .Where(entry => entry.BatchItemId == orderedItem.BatchItemId)
                .ToList();
            var actualQuantity = usesQuantityEntries
                ? entriesForItem.Sum(entry => entry.Quantity)
                : record.Instruments.Count(item =>
                    item.InstrumentTypeId == orderedItem.InstrumentTypeId && item.ModelId == orderedItem.ModelId);
            var difference = actualQuantity - orderedQuantity;
            return new ReceivingQuantityComparisonDto
            {
                BatchItemId = orderedItem.BatchItemId,
                InstrumentTypeId = orderedItem.InstrumentTypeId,
                InstrumentTypeName = orderedItem.InstrumentType?.TypeName ?? actualItem?.InstrumentType?.TypeName,
                ModelId = orderedItem.ModelId,
                ModelName = orderedItem.InstrumentModel?.ModelName ?? actualItem?.Model?.ModelName,
                InstrumentName = orderedItem.InstrumentName,
                OrderedQuantity = orderedQuantity,
                ActualQuantity = actualQuantity,
                Difference = difference,
                Status = difference < 0 ? "Short" : difference > 0 ? "Excess" : "Matched",
                // F-5: Truyền cờ Linh kiện để frontend phân biệt khi tạo container
                IsSparePart = orderedItem.IsSparePart,
                SparePartId = orderedItem.SparePartId
            };
        }).ToList();

        var unexpectedComparisons = record.QuantityEntries
            .Where(entry => !entry.BatchItemId.HasValue)
            .GroupBy(entry => new
            {
                entry.InstrumentTypeId,
                entry.ModelId,
                InstrumentName = entry.InstrumentName.Trim().ToUpperInvariant()
            })
            .Select(group =>
            {
                var sample = group.First();
                var actualQuantity = group.Sum(entry => entry.Quantity);
                return new ReceivingQuantityComparisonDto
                {
                    BatchItemId = null,
                    InstrumentTypeId = group.Key.InstrumentTypeId,
                    InstrumentTypeName = sample.InstrumentType?.TypeName,
                    ModelId = group.Key.ModelId,
                    ModelName = sample.Model?.ModelName,
                    InstrumentName = sample.InstrumentName,
                    OrderedQuantity = 0,
                    ActualQuantity = actualQuantity,
                    Difference = actualQuantity,
                    Status = "Excess"
                };
            })
            .ToList();

        return orderedComparisons.Concat(unexpectedComparisons).ToList();
    }
}
