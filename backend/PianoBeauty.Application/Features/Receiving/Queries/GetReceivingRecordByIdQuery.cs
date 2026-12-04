using System.Text.Json;
using PianoBeauty.Domain;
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
public record GetReceivingRecordsByIdsQuery(IReadOnlyCollection<long> Ids) : IRequest<Result<IReadOnlyList<ReceivingRecordDto>>>;

public sealed class GetReceivingRecordsByIdsQueryHandler(IReceivingRecordRepository receivingRecords)
    : IRequestHandler<GetReceivingRecordsByIdsQuery, Result<IReadOnlyList<ReceivingRecordDto>>>
{
    public async Task<Result<IReadOnlyList<ReceivingRecordDto>>> Handle(
        GetReceivingRecordsByIdsQuery request, CancellationToken cancellationToken)
    {
        var records = await receivingRecords.GetByIdsWithDetailsAsync(request.Ids.Distinct().ToList(), cancellationToken);
        var result = records.Select(record => GetReceivingRecordByIdQueryHandler.MapToDto(
            record,
            record.Inspections.OrderByDescending(item => item.InspectionDate)
                .ThenByDescending(item => item.ReceivingInspectionId)
                .FirstOrDefault())).ToList();
        return Result<IReadOnlyList<ReceivingRecordDto>>.Success(result);
    }
}

public class GetReceivingRecordByIdQueryHandler
    : IRequestHandler<GetReceivingRecordByIdQuery, Result<ReceivingRecordDto>>
{
    private readonly IReceivingRecordRepository _receivingRecords;

    private readonly IInboundDocumentRepository documents;
    private readonly IInvoiceReceiptRepository receipts;

    public GetReceivingRecordByIdQueryHandler(IReceivingRecordRepository receivingRecords, IInboundDocumentRepository documents, IInvoiceReceiptRepository receipts)
    {
        _receivingRecords = receivingRecords;
        this.documents = documents;
        this.receipts = receipts;
    }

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

        var detail = MapToDto(record, latestInspection);
        var ct = cancellationToken;
        if (!string.IsNullOrWhiteSpace(detail.InvoiceNo))
        {
            var invoice = await documents.GetReceiptInvoiceAsync(detail.InvoiceNo, request.Id, ct);
            if (string.IsNullOrWhiteSpace(detail.SupplierName) && !string.IsNullOrWhiteSpace(invoice?.SellerName))
                detail.SupplierName = invoice.SellerName.Trim();

            if (invoice is not null && invoice.ReceivingCode == detail.ReceivingCode)
                detail.CanRecoverInvoiceDeduction = InvoiceReceiptSnapshot.IsInterruptedDeduction(detail.Status, detail.BatchId, invoice)
                    && !await receipts.HasPlacementAsync(request.Id, ct);
            if (detail.Status == ReceivingRecordStatus.Completed && !string.IsNullOrWhiteSpace(invoice?.ReceivingRecordJson))
            {
                try
                {
                    using var document = JsonDocument.Parse(invoice.ReceivingRecordJson);
                    if (document.RootElement.ValueKind == JsonValueKind.Object
                        && document.RootElement.TryGetProperty("items", out var items)
                        && items.ValueKind == JsonValueKind.Array)
                        detail.Items = items.Deserialize<List<InvoiceReceivedItemDto>>(InvoiceReceiptSnapshot.Json);
                }
                catch (JsonException)
                {
                    // A legacy snapshot can use a different shape; the base receipt remains available.
                }
            }
        }
        return Result<ReceivingRecordDto>.Success(detail);
    }

    internal static ReceivingRecordDto MapToDto(
        ReceivingRecord r,
        ReceivingInspection? latestInspection,
        PianoBeauty.Domain.Entities.Batch? parentBatch = null)
    {
        return new ReceivingRecordDto
        {
            ReceivingRecordId = r.ReceivingRecordId,
            ReceivingCode = r.ReceivingCode,
            SupplierId = r.SupplierId,
            SupplierName = r.Supplier?.SupplierName,
            BatchId = r.BatchId,
            BatchCode = r.Batch?.BatchCode,
            InvoiceNo = r.InvoiceNo,
            ContractNo = r.ContractNo,
            ParentBatchId = r.Batch?.ParentBatchId,
            ParentBatchCode = r.Batch?.ParentBatch?.BatchCode ?? parentBatch?.BatchCode,
            Notes = r.Notes,
            Status = (r.Status == "Completed" && r.Batch?.Status == "WaitingSupplemental") ? "WaitingSupplemental" : r.Status,
            CreatedBy = r.CreatedBy,
            CreatedByUsername = r.CreatedByUser?.Username,
            AssignedTechnicianId = r.AssignedTechnicianId,
            AssignedTechnicianName = r.AssignedTechnician?.FullName,
            AssignedTechnicianUsername = r.AssignedTechnician?.Username,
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
                    LocationCode = i.Location?.LocationCode,
                    LocationName = i.Location?.LocationName,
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
                })
                .ToList(),
            QuantityEntries = r.QuantityEntries
                .OrderBy(e => e.ReceivedAt)
                .ThenBy(e => e.ReceivingQuantityEntryId)
                .Select(e =>
                {
                    var isEntrySparePart = false;
                    if (e.BatchItemId.HasValue)
                    {
                        var bi = r.Batch?.BatchItems.FirstOrDefault(b => b.BatchItemId == e.BatchItemId.Value)
                            ?? parentBatch?.BatchItems.FirstOrDefault(b => b.BatchItemId == e.BatchItemId.Value);
                        isEntrySparePart = bi?.IsSparePart == true || bi?.SparePartId != null;
                    }
                    else
                    {
                        isEntrySparePart = (e.Notes != null && (e.Notes.ToLower().Contains("linh kiện") || e.Notes.ToLower().Contains("linh kien") || e.Notes.ToLower().Contains("spare part")))
                            || (e.InstrumentName != null && (e.InstrumentName.ToLower().Contains("linh kiện") || e.InstrumentName.ToLower().Contains("linh kien")));
                    }

                    return new ReceivingQuantityEntryDto
                    {
                        ReceivingQuantityEntryId = e.ReceivingQuantityEntryId,
                        ReceivingRecordId = e.ReceivingRecordId,
                        BatchItemId = e.BatchItemId,
                        InstrumentTypeId = isEntrySparePart ? 0 : e.InstrumentTypeId,
                        ModelId = isEntrySparePart ? 0 : e.ModelId,
                        LocationId = e.LocationId,
                        LocationCode = e.Location != null ? e.Location.LocationCode : null,
                        LocationName = e.Location != null ? e.Location.LocationName : null,
                        ModelName = isEntrySparePart ? null : e.Model?.ModelName,
                        InstrumentName = e.InstrumentName,
                        ContainerName = e.ContainerName,
                        UnitPrice = e.PurchaseUnitPrice ?? e.BatchItem?.ProposedPurchasePrice,
                        Quantity = e.Quantity,
                        Notes = e.Notes,
                        ReceivedAt = e.ReceivedAt,
                        CreatedBy = e.CreatedBy,
                        CreatedByUsername = e.CreatedByUser?.Username,
                        CreatedAt = e.CreatedAt,
                        IsSparePart = isEntrySparePart
                    };
                })
                .ToList(),
            QuantityComparisons = BuildQuantityComparisons(r, parentBatch),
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
                .Select(bi =>
                {
                    PianoBeauty.Domain.Entities.BatchItem? parentItem = null;
                    if (parentBatch?.BatchItems != null)
                    {
                        if (bi.IsSparePart || bi.SparePartId != null)
                        {
                            parentItem = parentBatch.BatchItems.FirstOrDefault(p => p.SparePartId != null && p.SparePartId == bi.SparePartId)
                                ?? parentBatch.BatchItems.FirstOrDefault(p => p.IsSparePart && !string.IsNullOrWhiteSpace(bi.InstrumentName) && string.Equals(p.InstrumentName, bi.InstrumentName, StringComparison.OrdinalIgnoreCase));
                        }
                        else
                        {
                            parentItem = parentBatch.BatchItems.FirstOrDefault(p => !p.IsSparePart && p.SparePartId == null && p.ModelId == bi.ModelId && p.InstrumentTypeId == bi.InstrumentTypeId);
                        }
                    }

                    var isSparePart = bi.IsSparePart || (parentItem?.IsSparePart ?? false) || bi.SparePartId != null || parentItem?.SparePartId != null;
                    var sparePart = bi.SparePart ?? parentItem?.SparePart;
                    var sparePartId = bi.SparePartId ?? parentItem?.SparePartId;

                    return new ReceivingBatchItemDto
                    {
                        BatchItemId = bi.BatchItemId,
                        Condition = string.IsNullOrWhiteSpace(bi.Condition) ? (parentItem?.Condition ?? "Normal") : bi.Condition,
                        InstrumentTypeId = isSparePart ? 0 : (bi.InstrumentTypeId != 0 ? bi.InstrumentTypeId : (parentItem?.InstrumentTypeId ?? 0)),
                        ModelId = isSparePart ? 0 : (bi.ModelId != 0 ? bi.ModelId : (parentItem?.ModelId ?? 0)),
                        InstrumentName = bi.InstrumentName ?? parentItem?.InstrumentName,
                        Quantity = bi.Quantity,
                        ProposedPurchasePrice = bi.ProposedPurchasePrice > 0 ? bi.ProposedPurchasePrice : (parentItem?.ProposedPurchasePrice ?? 0),
                        SparePartId = sparePartId,
                        SparePartCode = sparePart?.PartCode,
                        SparePartCategory = sparePart?.Category,
                        IsSparePart = isSparePart,
                        PackageQuantity = bi.PackageQuantity ?? parentItem?.PackageQuantity,
                        QuantityPerPackage = bi.QuantityPerPackage ?? parentItem?.QuantityPerPackage
                    };
                })
                .ToList() ?? new List<ReceivingBatchItemDto>()
        };
    }

    internal static IReadOnlyList<ReceivingQuantityComparisonDto> BuildQuantityComparisons(
        ReceivingRecord record,
        PianoBeauty.Domain.Entities.Batch? parentBatch = null)
    {
        var orderedItems = record.Batch?.BatchItems
            .OrderBy(item => item.BatchItemId)
            .ToList() ?? [];
        var usesQuantityEntries = record.QuantityEntries.Count > 0;

        var orderedComparisons = orderedItems.Select(orderedItem =>
        {
            PianoBeauty.Domain.Entities.BatchItem? parentItem = null;
            if (parentBatch?.BatchItems != null)
            {
                if (orderedItem.IsSparePart || orderedItem.SparePartId != null)
                {
                    parentItem = parentBatch.BatchItems.FirstOrDefault(p => p.SparePartId != null && p.SparePartId == orderedItem.SparePartId)
                        ?? parentBatch.BatchItems.FirstOrDefault(p => p.IsSparePart && !string.IsNullOrWhiteSpace(orderedItem.InstrumentName) && string.Equals(p.InstrumentName, orderedItem.InstrumentName, StringComparison.OrdinalIgnoreCase));
                }
                else
                {
                    parentItem = parentBatch.BatchItems.FirstOrDefault(p => !p.IsSparePart && p.SparePartId == null && p.ModelId == orderedItem.ModelId && p.InstrumentTypeId == orderedItem.InstrumentTypeId);
                }
            }

            var isSparePart = orderedItem.IsSparePart || (parentItem?.IsSparePart ?? false) || orderedItem.SparePartId != null || parentItem?.SparePartId != null;
            var sparePart = orderedItem.SparePart ?? parentItem?.SparePart;
            var sparePartId = orderedItem.SparePartId ?? parentItem?.SparePartId;
            var instrumentType = isSparePart ? null : (orderedItem.InstrumentType ?? parentItem?.InstrumentType);
            var instrumentModel = isSparePart ? null : (orderedItem.InstrumentModel ?? parentItem?.InstrumentModel);
            var instrumentName = orderedItem.InstrumentName ?? parentItem?.InstrumentName;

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
                InstrumentTypeId = isSparePart ? 0 : orderedItem.InstrumentTypeId,
                InstrumentTypeName = isSparePart ? null : (instrumentType?.TypeName ?? actualItem?.InstrumentType?.TypeName),
                ModelId = isSparePart ? 0 : orderedItem.ModelId,
                ModelName = isSparePart ? null : (instrumentModel?.ModelName ?? actualItem?.Model?.ModelName),
                InstrumentName = instrumentName,
                OrderedQuantity = orderedQuantity,
                ActualQuantity = actualQuantity,
                Difference = difference,
                Status = difference < 0 ? "Short" : difference > 0 ? "Excess" : "Matched",
                IsSparePart = isSparePart,
                SparePartId = sparePartId,
                SparePartCode = sparePart?.PartCode,
                SparePartCategory = sparePart?.Category,
                PackageQuantity = orderedItem.PackageQuantity ?? parentItem?.PackageQuantity,
                QuantityPerPackage = orderedItem.QuantityPerPackage ?? parentItem?.QuantityPerPackage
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
                var isSparePart = group.Any(e =>
                    (e.Notes != null && (e.Notes.ToLower().Contains("linh kiện") || e.Notes.ToLower().Contains("linh kien") || e.Notes.ToLower().Contains("spare part")))
                    || (e.InstrumentName != null && (e.InstrumentName.ToLower().Contains("linh kiện") || e.InstrumentName.ToLower().Contains("linh kien")))
                );

                return new ReceivingQuantityComparisonDto
                {
                    BatchItemId = null,
                    InstrumentTypeId = isSparePart ? 0 : group.Key.InstrumentTypeId,
                    InstrumentTypeName = isSparePart ? null : (sample.InstrumentType?.TypeName ?? "Piano"),
                    ModelId = isSparePart ? 0 : group.Key.ModelId,
                    ModelName = isSparePart ? null : (sample.Model?.ModelName ?? sample.InstrumentName),
                    InstrumentName = sample.InstrumentName,
                    OrderedQuantity = 0,
                    ActualQuantity = actualQuantity,
                    Difference = actualQuantity,
                    Status = "Excess",
                    IsSparePart = isSparePart
                };
            })
            .ToList();

        return orderedComparisons.Concat(unexpectedComparisons).ToList();
    }
}
