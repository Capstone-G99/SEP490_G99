using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.WarehouseTransferTasks;

public sealed record GetWarehouseTransfersQuery(TransferCaller Caller) : IRequest<OperationOutcome>;

public sealed class GetWarehouseTransfersQueryHandler(IWarehouseTransferTasksRepository repository)
    : IRequestHandler<GetWarehouseTransfersQuery, OperationOutcome>
{
    public Task<OperationOutcome> Handle(GetWarehouseTransfersQuery request, CancellationToken cancellationToken)
    {
        return repository.GetAllAsync(request.Caller, cancellationToken);
    }
}

public sealed record GetArrangementOptionsQuery(TransferCaller Caller) : IRequest<OperationOutcome>;

public sealed class GetArrangementOptionsQueryHandler(IWarehouseTransferTasksRepository repository)
    : IRequestHandler<GetArrangementOptionsQuery, OperationOutcome>
{
    public Task<OperationOutcome> Handle(GetArrangementOptionsQuery request, CancellationToken cancellationToken)
    {
        return repository.ArrangementOptionsAsync(request.Caller, cancellationToken);
    }
}
