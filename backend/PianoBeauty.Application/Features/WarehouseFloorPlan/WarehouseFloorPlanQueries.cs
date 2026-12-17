using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.WarehouseFloorPlan;

public sealed record GetWarehouseFloorPlanQuery() : IRequest<OperationOutcome>;

public sealed class GetWarehouseFloorPlanQueryHandler(IWarehouseFloorPlanRepository repository)
    : IRequestHandler<GetWarehouseFloorPlanQuery, OperationOutcome>
{
    public Task<OperationOutcome> Handle(GetWarehouseFloorPlanQuery request, CancellationToken cancellationToken)
    {
        return repository.GetAsync(cancellationToken);
    }
}
