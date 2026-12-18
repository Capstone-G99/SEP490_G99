using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.WarehouseTransferTasks;

public sealed record AssignWarehouseArrangementCommand(ArrangementAssignment Input, TransferCaller Caller) : IRequest<OperationOutcome>;

public sealed class AssignWarehouseArrangementCommandHandler(IWarehouseTransferTasksRepository repository)
    : IRequestHandler<AssignWarehouseArrangementCommand, OperationOutcome>
{
    public Task<OperationOutcome> Handle(
        AssignWarehouseArrangementCommand request,
        CancellationToken cancellationToken)
    {
        return repository.AssignArrangementAsync(request.Input, request.Caller, cancellationToken);
    }
}

public sealed record AssignWarehouseTransferCommand(Assignment Input, TransferCaller Caller) : IRequest<OperationOutcome>;

public sealed class AssignWarehouseTransferCommandHandler(IWarehouseTransferTasksRepository repository)
    : IRequestHandler<AssignWarehouseTransferCommand, OperationOutcome>
{
    public Task<OperationOutcome> Handle(
        AssignWarehouseTransferCommand request,
        CancellationToken cancellationToken)
    {
        return repository.AssignAsync(request.Input, request.Caller, cancellationToken);
    }
}

public sealed record CompleteWarehouseTransferCommand(string TaskId, Completion Input, TransferCaller Caller) : IRequest<OperationOutcome>;

public sealed class CompleteWarehouseTransferCommandHandler(IWarehouseTransferTasksRepository repository)
    : IRequestHandler<CompleteWarehouseTransferCommand, OperationOutcome>
{
    public Task<OperationOutcome> Handle(
        CompleteWarehouseTransferCommand request,
        CancellationToken cancellationToken)
    {
        return repository.CompleteAsync(request.TaskId, request.Input, request.Caller, cancellationToken);
    }
}

public sealed record CancelWarehouseTransferCommand(string TaskId, TransferCaller Caller) : IRequest<OperationOutcome>;

public sealed class CancelWarehouseTransferCommandHandler(IWarehouseTransferTasksRepository repository)
    : IRequestHandler<CancelWarehouseTransferCommand, OperationOutcome>
{
    public Task<OperationOutcome> Handle(
        CancelWarehouseTransferCommand request,
        CancellationToken cancellationToken)
    {
        return repository.CancelAsync(request.TaskId, request.Caller, cancellationToken);
    }
}
