using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.Inventory.Queries;

public sealed record GetInstrumentAssessmentsQuery(long? RepairOrderId, long? InstrumentId) : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class GetInstrumentAssessmentsQueryHandler(IBusinessInventoryRepository repository)
    : IRequestHandler<GetInstrumentAssessmentsQuery, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(GetInstrumentAssessmentsQuery request, CancellationToken ct)
    {
        return repository.GetInstrumentAssessmentsAsync(request.RepairOrderId, request.InstrumentId, ct);
    }
}
