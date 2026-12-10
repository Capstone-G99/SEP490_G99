using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.Inventory.Queries;

public sealed record GetDispatchOrdersQuery(DispatchOrderActorDto Actor) : IRequest<Result<DispatchOrderResponseDto>>;
public sealed record ExportDispatchInvoiceQuery(long Id, bool IncludeSellerDetails, DispatchOrderActorDto Actor) : IRequest<Result<DispatchOrderResponseDto>>;
public sealed record GetDispatchReturnTasksQuery(long Id, DispatchOrderActorDto Actor) : IRequest<Result<DispatchOrderResponseDto>>;

public sealed class GetDispatchOrdersQueryHandler(IDispatchOrderWorkflow workflow) : IRequestHandler<GetDispatchOrdersQuery, Result<DispatchOrderResponseDto>>
{ public Task<Result<DispatchOrderResponseDto>> Handle(GetDispatchOrdersQuery r, CancellationToken ct) => workflow.GetAllAsync(r.Actor, ct); }
public sealed class ExportDispatchInvoiceQueryHandler(IDispatchOrderWorkflow workflow) : IRequestHandler<ExportDispatchInvoiceQuery, Result<DispatchOrderResponseDto>>
{ public Task<Result<DispatchOrderResponseDto>> Handle(ExportDispatchInvoiceQuery r, CancellationToken ct) => workflow.ExportInvoiceAsync(r.Id, r.IncludeSellerDetails, r.Actor, ct); }
public sealed class GetDispatchReturnTasksQueryHandler(IDispatchOrderWorkflow workflow) : IRequestHandler<GetDispatchReturnTasksQuery, Result<DispatchOrderResponseDto>>
{ public Task<Result<DispatchOrderResponseDto>> Handle(GetDispatchReturnTasksQuery r, CancellationToken ct) => workflow.GetReturnTasksAsync(r.Id, r.Actor, ct); }
