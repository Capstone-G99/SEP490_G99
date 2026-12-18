using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.WarehouseFloorPlan;

public sealed record SaveWarehouseFloorPlanCommand(WarehouseFloorPlanDocument Document) : IRequest<OperationOutcome>;

public sealed class SaveWarehouseFloorPlanCommandHandler(IWarehouseFloorPlanRepository repository)
    : IRequestHandler<SaveWarehouseFloorPlanCommand, OperationOutcome>
{
    public Task<OperationOutcome> Handle(
        SaveWarehouseFloorPlanCommand request,
        CancellationToken cancellationToken)
    {
        return repository.SaveAsync(request.Document, cancellationToken);
    }
}
