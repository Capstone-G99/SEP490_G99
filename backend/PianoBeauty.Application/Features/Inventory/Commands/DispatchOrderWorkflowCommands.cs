using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.Inventory.Commands;

public sealed record ConfirmDispatchRefundCommand(long Id, ConfirmDispatchRefundDto Input, DispatchOrderActorDto Actor) : IRequest<Result<DispatchOrderResponseDto>>;
public sealed record UpdateDispatchOrderCommand(long Id, UpdateDispatchOrderDto Input, DispatchOrderActorDto Actor) : IRequest<Result<DispatchOrderResponseDto>>;
public sealed record StoreOnSiteFailureCommand(long Id, StoreOnSiteFailureDto Input, DispatchOrderActorDto Actor) : IRequest<Result<DispatchOrderResponseDto>>;
public sealed record ConfirmDispatchReturnArrivalCommand(
    long Id,
    ConfirmDispatchReturnArrivalDto Input,
    DispatchOrderActorDto Actor) : IRequest<Result<DispatchOrderResponseDto>>;
public sealed record AssignDispatchReturnCommand(long Id, AssignDispatchReturnDto Input, DispatchOrderActorDto Actor) : IRequest<Result<DispatchOrderResponseDto>>;
public sealed record StoreDispatchReturnCommand(long Id, StoreDispatchReturnDto Input, DispatchOrderActorDto Actor) : IRequest<Result<DispatchOrderResponseDto>>;
public sealed record CreateDispatchWarrantyCommand(long Id, CreateDispatchWarrantyDto Input, DispatchOrderActorDto Actor) : IRequest<Result<DispatchOrderResponseDto>>;
public sealed record ReportDispatchWarrantyCommand(
    long Id,
    string RequestId,
    ReportDispatchWarrantyDto Input,
    DispatchOrderActorDto Actor) : IRequest<Result<DispatchOrderResponseDto>>;

public sealed class ConfirmDispatchRefundCommandHandler(IDispatchOrderRepository orders)
    : IRequestHandler<ConfirmDispatchRefundCommand, Result<DispatchOrderResponseDto>>
{
    public Task<Result<DispatchOrderResponseDto>> Handle(ConfirmDispatchRefundCommand request, CancellationToken ct)
    {
        return orders.ConfirmRefundItemsAsync(request.Id, request.Input, request.Actor, ct);
    }
}

public sealed class UpdateDispatchOrderCommandHandler(IDispatchOrderRepository orders)
    : IRequestHandler<UpdateDispatchOrderCommand, Result<DispatchOrderResponseDto>>
{
    public Task<Result<DispatchOrderResponseDto>> Handle(UpdateDispatchOrderCommand request, CancellationToken ct)
    {
        return orders.UpdateAsync(request.Id, request.Input, request.Actor, ct);
    }
}

public sealed class StoreOnSiteFailureCommandHandler(IDispatchOrderRepository orders)
    : IRequestHandler<StoreOnSiteFailureCommand, Result<DispatchOrderResponseDto>>
{
    public Task<Result<DispatchOrderResponseDto>> Handle(StoreOnSiteFailureCommand request, CancellationToken ct)
    {
        return orders.StoreOnSiteFailureAsync(request.Id, request.Input, request.Actor, ct);
    }
}

public sealed class ConfirmDispatchReturnArrivalCommandHandler(IDispatchOrderRepository orders)
    : IRequestHandler<ConfirmDispatchReturnArrivalCommand, Result<DispatchOrderResponseDto>>
{
    public Task<Result<DispatchOrderResponseDto>> Handle(ConfirmDispatchReturnArrivalCommand request, CancellationToken ct)
    {
        return orders.ConfirmReturnArrivalAsync(request.Id, request.Input, request.Actor, ct);
    }
}

public sealed class AssignDispatchReturnCommandHandler(IDispatchOrderRepository orders)
    : IRequestHandler<AssignDispatchReturnCommand, Result<DispatchOrderResponseDto>>
{
    public Task<Result<DispatchOrderResponseDto>> Handle(AssignDispatchReturnCommand request, CancellationToken ct)
    {
        return orders.AssignReturnedRepairAsync(request.Id, request.Input, request.Actor, ct);
    }
}

public sealed class StoreDispatchReturnCommandHandler(IDispatchOrderRepository orders)
    : IRequestHandler<StoreDispatchReturnCommand, Result<DispatchOrderResponseDto>>
{
    public Task<Result<DispatchOrderResponseDto>> Handle(StoreDispatchReturnCommand request, CancellationToken ct)
    {
        return orders.StoreReturnedRepairAsync(request.Id, request.Input, request.Actor, ct);
    }
}

public sealed class CreateDispatchWarrantyCommandHandler(IDispatchOrderRepository orders)
    : IRequestHandler<CreateDispatchWarrantyCommand, Result<DispatchOrderResponseDto>>
{
    public Task<Result<DispatchOrderResponseDto>> Handle(CreateDispatchWarrantyCommand request, CancellationToken ct)
    {
        return orders.CreateWarrantyAsync(request.Id, request.Input, request.Actor, ct);
    }
}

public sealed class ReportDispatchWarrantyCommandHandler(IDispatchOrderRepository orders)
    : IRequestHandler<ReportDispatchWarrantyCommand, Result<DispatchOrderResponseDto>>
{
    public Task<Result<DispatchOrderResponseDto>> Handle(ReportDispatchWarrantyCommand request, CancellationToken ct)
    {
        return orders.ReportWarrantyAsync(request.Id, request.RequestId, request.Input, request.Actor, ct);
    }
}
