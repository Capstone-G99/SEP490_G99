using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.Inventory.Commands;

public sealed record ConfirmDispatchRefundCommand(long Id, ConfirmDispatchRefundDto Input, DispatchOrderActorDto Actor) : IRequest<Result<DispatchOrderResponseDto>>;
public sealed record UpdateDispatchOrderCommand(long Id, UpdateDispatchOrderDto Input, DispatchOrderActorDto Actor) : IRequest<Result<DispatchOrderResponseDto>>;
public sealed record StoreOnSiteFailureCommand(long Id, StoreOnSiteFailureDto Input, DispatchOrderActorDto Actor) : IRequest<Result<DispatchOrderResponseDto>>;
public sealed record ConfirmDispatchReturnArrivalCommand(long Id, ConfirmDispatchReturnArrivalDto Input, DispatchOrderActorDto Actor) : IRequest<Result<DispatchOrderResponseDto>>;
public sealed record AssignDispatchReturnCommand(long Id, AssignDispatchReturnDto Input, DispatchOrderActorDto Actor) : IRequest<Result<DispatchOrderResponseDto>>;
public sealed record StoreDispatchReturnCommand(long Id, StoreDispatchReturnDto Input, DispatchOrderActorDto Actor) : IRequest<Result<DispatchOrderResponseDto>>;
public sealed record CreateDispatchWarrantyCommand(long Id, CreateDispatchWarrantyDto Input, DispatchOrderActorDto Actor) : IRequest<Result<DispatchOrderResponseDto>>;
public sealed record ReportDispatchWarrantyCommand(long Id, string RequestId, ReportDispatchWarrantyDto Input, DispatchOrderActorDto Actor) : IRequest<Result<DispatchOrderResponseDto>>;

public sealed class ConfirmDispatchRefundCommandHandler(IDispatchOrderWorkflow workflow) : IRequestHandler<ConfirmDispatchRefundCommand, Result<DispatchOrderResponseDto>>
{ public Task<Result<DispatchOrderResponseDto>> Handle(ConfirmDispatchRefundCommand r, CancellationToken ct) => workflow.ConfirmRefundItemsAsync(r.Id, r.Input, r.Actor, ct); }
public sealed class UpdateDispatchOrderCommandHandler(IDispatchOrderWorkflow workflow) : IRequestHandler<UpdateDispatchOrderCommand, Result<DispatchOrderResponseDto>>
{ public Task<Result<DispatchOrderResponseDto>> Handle(UpdateDispatchOrderCommand r, CancellationToken ct) => workflow.UpdateAsync(r.Id, r.Input, r.Actor, ct); }
public sealed class StoreOnSiteFailureCommandHandler(IDispatchOrderWorkflow workflow) : IRequestHandler<StoreOnSiteFailureCommand, Result<DispatchOrderResponseDto>>
{ public Task<Result<DispatchOrderResponseDto>> Handle(StoreOnSiteFailureCommand r, CancellationToken ct) => workflow.StoreOnSiteFailureAsync(r.Id, r.Input, r.Actor, ct); }
public sealed class ConfirmDispatchReturnArrivalCommandHandler(IDispatchOrderWorkflow workflow) : IRequestHandler<ConfirmDispatchReturnArrivalCommand, Result<DispatchOrderResponseDto>>
{ public Task<Result<DispatchOrderResponseDto>> Handle(ConfirmDispatchReturnArrivalCommand r, CancellationToken ct) => workflow.ConfirmReturnArrivalAsync(r.Id, r.Input, r.Actor, ct); }
public sealed class AssignDispatchReturnCommandHandler(IDispatchOrderWorkflow workflow) : IRequestHandler<AssignDispatchReturnCommand, Result<DispatchOrderResponseDto>>
{ public Task<Result<DispatchOrderResponseDto>> Handle(AssignDispatchReturnCommand r, CancellationToken ct) => workflow.AssignReturnedRepairAsync(r.Id, r.Input, r.Actor, ct); }
public sealed class StoreDispatchReturnCommandHandler(IDispatchOrderWorkflow workflow) : IRequestHandler<StoreDispatchReturnCommand, Result<DispatchOrderResponseDto>>
{ public Task<Result<DispatchOrderResponseDto>> Handle(StoreDispatchReturnCommand r, CancellationToken ct) => workflow.StoreReturnedRepairAsync(r.Id, r.Input, r.Actor, ct); }
public sealed class CreateDispatchWarrantyCommandHandler(IDispatchOrderWorkflow workflow) : IRequestHandler<CreateDispatchWarrantyCommand, Result<DispatchOrderResponseDto>>
{ public Task<Result<DispatchOrderResponseDto>> Handle(CreateDispatchWarrantyCommand r, CancellationToken ct) => workflow.CreateWarrantyAsync(r.Id, r.Input, r.Actor, ct); }
public sealed class ReportDispatchWarrantyCommandHandler(IDispatchOrderWorkflow workflow) : IRequestHandler<ReportDispatchWarrantyCommand, Result<DispatchOrderResponseDto>>
{ public Task<Result<DispatchOrderResponseDto>> Handle(ReportDispatchWarrantyCommand r, CancellationToken ct) => workflow.ReportWarrantyAsync(r.Id, r.RequestId, r.Input, r.Actor, ct); }
