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
            InstrumentCount = batch.Instruments?.Count ?? 0,
            Instruments = batch.Instruments?.Select(i => new InstrumentSummaryDto
            {
                InstrumentId = i.InstrumentId,
                InventoryNumber = i.InventoryNumber,
                Status = i.Status
            }).ToList() ?? new List<InstrumentSummaryDto>(),
            BatchItems = batch.BatchItems?.Select(i => new BatchItemDto
            {
                BatchItemId = i.BatchItemId,
                BatchId = i.BatchId,
                Condition = i.Condition,
                InstrumentTypeId = i.InstrumentTypeId,
                InstrumentTypeName = i.InstrumentType?.TypeName,
                ModelId = i.ModelId,
                ModelName = i.InstrumentModel?.ModelName,
                InstrumentName = i.InstrumentName,
                SerialNumber = i.SerialNumber,
                Quantity = i.Quantity,
                Year = i.Year,
                Origin = i.Origin,
                ProposedPurchasePrice = i.ProposedPurchasePrice
            }).ToList() ?? new List<BatchItemDto>(),
            OrderDate = batch.OrderDate,
            WarehouseId = batch.WarehouseId,
            PaymentMethod = batch.PaymentMethod,
            ExpectedShipDate = batch.ExpectedShipDate,
            TotalQuantity = batch.TotalQuantity,
            Status = batch.Status,
            PurchaseProposalId = batch.PurchaseProposalId,
            PurchaseProposalCode = batch.PurchaseProposal?.ProposalCode,
            PurchaseProposalTitle = batch.PurchaseProposal?.Title,
            ParentBatchId = batch.ParentBatchId,
            ParentBatchCode = batch.ParentBatch?.BatchCode
        };

        return Result<BatchDetailDto>.Success(dto);
    }
}
