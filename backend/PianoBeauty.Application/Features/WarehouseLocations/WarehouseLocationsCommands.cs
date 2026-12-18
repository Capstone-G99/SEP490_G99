using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.WarehouseLocations.DTOs;

namespace PianoBeauty.Application.Features.WarehouseLocations;

public sealed record UpdateLocationLabelsCommand(long Id, UpdateWarehouseLocationLabelsDto Dto) : IRequest<OperationOutcome>;

public sealed class UpdateLocationLabelsCommandHandler(IWarehouseLocationMaintenanceRepository repository)
    : IRequestHandler<UpdateLocationLabelsCommand, OperationOutcome>
{
    public Task<OperationOutcome> Handle(UpdateLocationLabelsCommand request, CancellationToken cancellationToken)
    {
        return repository.UpdateLabelsAsync(request.Id, request.Dto, cancellationToken);
    }
}

public sealed record DeactivateLocationsCommand(DeactivateLocationsRequest Request) : IRequest<OperationOutcome>;

public sealed class DeactivateLocationsCommandHandler(IWarehouseLocationMaintenanceRepository repository)
    : IRequestHandler<DeactivateLocationsCommand, OperationOutcome>
{
    public Task<OperationOutcome> Handle(DeactivateLocationsCommand request, CancellationToken cancellationToken)
    {
        return repository.DeactivateAsync(request.Request, cancellationToken);
    }
}

public sealed record ClearInventoryTestDataCommand() : IRequest<OperationOutcome>;

public sealed class ClearInventoryTestDataCommandHandler(IWarehouseLocationMaintenanceRepository repository)
    : IRequestHandler<ClearInventoryTestDataCommand, OperationOutcome>
{
    public Task<OperationOutcome> Handle(
        ClearInventoryTestDataCommand request,
        CancellationToken cancellationToken)
    {
        return repository.ClearInventoryTestDataAsync();
    }
}
