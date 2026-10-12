using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Batches.DTOs;

namespace PianoBeauty.Application.Features.Batches.Queries;

public record GetAllBatchesQuery(long? SupplierId = null) : IRequest<Result<IReadOnlyList<BatchDto>>>;

public class GetAllBatchesQueryHandler : IRequestHandler<GetAllBatchesQuery, Result<IReadOnlyList<BatchDto>>>
{
    private readonly IBatchRepository _repository;

    public GetAllBatchesQueryHandler(IBatchRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<IReadOnlyList<BatchDto>>> Handle(GetAllBatchesQuery request, CancellationToken cancellationToken = default)
    {
        IReadOnlyList<Domain.Entities.Batch> batches;

        if (request.SupplierId.HasValue)
        {
            batches = await _repository.GetBySupplierIdAsync(request.SupplierId.Value);
        }
        else
        {
            batches = await _repository.GetAllAsync();
        }

        static bool HasIncompleteDescendant(long batchId, IReadOnlyList<Domain.Entities.Batch> all)
        {
            var children = all.Where(x => x.ParentBatchId == batchId).ToList();
            if (children.Count == 0) return false;
            if (children.Any(c => c.Status != "Completed")) return true;
            return children.Any(c => HasIncompleteDescendant(c.BatchId, all));
        }

        var dtos = batches.Select(b =>
        {
            var instCount = b.BatchItems
                ?.Where(bi => !bi.IsSparePart && !bi.SparePartId.HasValue && bi.SparePart == null)
                .Sum(bi => bi.Quantity) ?? 0;
            var partCount = b.BatchItems
                ?.Where(bi => bi.IsSparePart || bi.SparePartId.HasValue || bi.SparePart != null)
                .Sum(bi => bi.Quantity) ?? 0;

            var effectiveStatus = b.Status;
            if (effectiveStatus == "Completed" && HasIncompleteDescendant(b.BatchId, batches))
            {
                effectiveStatus = "WaitingSupplemental";
            }

            return new BatchDto
            {
                BatchId = b.BatchId,
                BatchCode = b.BatchCode,
                Source = b.Source,
                SupplierId = b.SupplierId,
                ReceivedDate = b.ReceivedDate,
                Notes = b.Notes,
                CreatedAt = b.CreatedAt,
                UpdatedAt = b.UpdatedAt,
                OrderDate = b.OrderDate,
                WarehouseId = b.WarehouseId,
                PaymentMethod = b.PaymentMethod,
                ExpectedShipDate = b.ExpectedShipDate,
                TotalQuantity = b.TotalQuantity > 0 ? b.TotalQuantity : (instCount + partCount),
                InstrumentCount = instCount,
                SparePartCount = partCount,
                Status = effectiveStatus,
                PurchaseProposalId = b.PurchaseProposalId,
                PurchaseProposalCode = b.PurchaseProposal?.ProposalCode,
                PurchaseProposalTitle = b.PurchaseProposal?.Title,
                ParentBatchId = b.ParentBatchId,
                ParentBatchCode = b.ParentBatch?.BatchCode
            };
        }).ToList();

        return Result<IReadOnlyList<BatchDto>>.Success(dtos);
    }
}
