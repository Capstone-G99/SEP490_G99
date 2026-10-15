using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Batches.DTOs;

namespace PianoBeauty.Application.Features.Batches.Queries;

public record GetBatchByIdQuery(long Id) : IRequest<Result<BatchDetailDto>>;

public class GetBatchByIdQueryHandler : IRequestHandler<GetBatchByIdQuery, Result<BatchDetailDto>>
{
    private readonly IBatchRepository _batchRepository;

    public GetBatchByIdQueryHandler(IBatchRepository batchRepository)
    {
        _batchRepository = batchRepository;
    }

    public async Task<Result<BatchDetailDto>> Handle(GetBatchByIdQuery request, CancellationToken cancellationToken)
    {
        var batch = await _batchRepository.GetByIdWithInstrumentsAsync(request.Id);
        if (batch == null)
        {
            return Result<BatchDetailDto>.Failure("Không tìm thấy lô hàng", 404);
        }

        PianoBeauty.Domain.Entities.Batch? parentBatch = null;
        if (batch.ParentBatchId.HasValue)
        {
            parentBatch = await _batchRepository.GetByIdWithInstrumentsAsync(batch.ParentBatchId.Value);
        }

        var batchItemDtos = batch.BatchItems?.Select(i =>
        {
            PianoBeauty.Domain.Entities.BatchItem? parentItem = null;
            if (parentBatch?.BatchItems != null)
            {
                if (i.IsSparePart || i.SparePartId != null)
                {
                    parentItem = parentBatch.BatchItems.FirstOrDefault(p => p.SparePartId != null && p.SparePartId == i.SparePartId)
                        ?? parentBatch.BatchItems.FirstOrDefault(p => p.IsSparePart && !string.IsNullOrWhiteSpace(i.InstrumentName) && string.Equals(p.InstrumentName, i.InstrumentName, StringComparison.OrdinalIgnoreCase));
                }
                else
                {
                    parentItem = parentBatch.BatchItems.FirstOrDefault(p => !p.IsSparePart && p.SparePartId == null && p.ModelId == i.ModelId && p.InstrumentTypeId == i.InstrumentTypeId);
                }
            }

            var isSparePart = i.IsSparePart || (parentItem?.IsSparePart ?? false) || i.SparePartId != null || parentItem?.SparePartId != null;
            var sparePart = i.SparePart ?? parentItem?.SparePart;
            var sparePartId = i.SparePartId ?? parentItem?.SparePartId;
            var instrumentType = isSparePart ? null : (i.InstrumentType ?? parentItem?.InstrumentType);
            var instrumentModel = isSparePart ? null : (i.InstrumentModel ?? parentItem?.InstrumentModel);
            var instrumentName = i.InstrumentName ?? parentItem?.InstrumentName;

            return new BatchItemDto
            {
                BatchItemId = i.BatchItemId,
                BatchId = i.BatchId,
                Condition = string.IsNullOrWhiteSpace(i.Condition) ? (parentItem?.Condition ?? "Normal") : i.Condition,
                InstrumentTypeId = isSparePart ? 0 : (i.InstrumentTypeId != 0 ? i.InstrumentTypeId : (parentItem?.InstrumentTypeId ?? 0)),
                InstrumentTypeName = isSparePart ? null : instrumentType?.TypeName,
                BrandId = isSparePart ? null : instrumentModel?.BrandId,
                BrandName = isSparePart ? null : instrumentModel?.Brand?.BrandName,
                ModelId = isSparePart ? 0 : (i.ModelId != 0 ? i.ModelId : (parentItem?.ModelId ?? 0)),
                ModelName = isSparePart ? null : instrumentModel?.ModelName,
                InstrumentName = instrumentName,
                SerialNumber = i.SerialNumber,
                Quantity = i.Quantity,
                Year = i.Year ?? parentItem?.Year,
                Origin = string.IsNullOrWhiteSpace(i.Origin) ? parentItem?.Origin : i.Origin,
                ProposedPurchasePrice = i.ProposedPurchasePrice > 0 ? i.ProposedPurchasePrice : (parentItem?.ProposedPurchasePrice ?? 0),
                IsSparePart = isSparePart,
                SparePartId = sparePartId,
                PartCode = sparePart?.PartCode,
                PartName = sparePart?.PartName ?? (isSparePart ? instrumentName : null),
                PartCategory = sparePart?.Category,
                PartUnit = sparePart?.Unit,
                PackageQuantity = i.PackageQuantity ?? parentItem?.PackageQuantity,
                QuantityPerPackage = i.QuantityPerPackage ?? parentItem?.QuantityPerPackage
            };
        }).ToList() ?? new List<BatchItemDto>();

        var dto = new BatchDetailDto
        {
            BatchId = batch.BatchId,
            BatchCode = batch.BatchCode,
            Source = batch.Source,
            SupplierId = batch.SupplierId,
            ReceivedDate = batch.ReceivedDate,
            Notes = batch.Notes,
            CreatedAt = batch.CreatedAt,
            UpdatedAt = batch.UpdatedAt,
            Supplier = batch.Supplier != null ? new SupplierDto
            {
                SupplierId = batch.Supplier.SupplierId,
                SupplierName = batch.Supplier.SupplierName
            } : null,
            InstrumentCount = batchItemDtos
                .Where(bi => !bi.IsSparePart && !bi.SparePartId.HasValue)
                .Sum(bi => bi.Quantity),
            SparePartCount = batchItemDtos
                .Where(bi => bi.IsSparePart || bi.SparePartId.HasValue)
                .Sum(bi => bi.Quantity),
            Instruments = batch.Instruments?.Select(i => new InstrumentSummaryDto
            {
                InstrumentId = i.InstrumentId,
                InventoryNumber = i.InventoryNumber,
                Status = i.Status
            }).ToList() ?? new List<InstrumentSummaryDto>(),
            BatchItems = batchItemDtos,
            OrderDate = batch.OrderDate,
            PaymentMethod = batch.PaymentMethod,
            ExpectedShipDate = batch.ExpectedShipDate,
            TotalQuantity = batch.TotalQuantity,
            Status = (batch.Status == "Completed" && (await _batchRepository.GetByParentBatchIdAsync(batch.BatchId)).Any(c => c.Status != "Completed")) ? "WaitingSupplemental" : batch.Status,
            PurchaseProposalId = batch.PurchaseProposalId,
            PurchaseProposalCode = batch.PurchaseProposal?.ProposalCode,
            PurchaseProposalTitle = batch.PurchaseProposal?.Title,
            ParentBatchId = batch.ParentBatchId,
            ParentBatchCode = batch.ParentBatch?.BatchCode
        };

        return Result<BatchDetailDto>.Success(dto);
    }
}
