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
            }).ToList() ?? new List<InstrumentSummaryDto>()
        };

        return Result<BatchDetailDto>.Success(dto);
    }
}
