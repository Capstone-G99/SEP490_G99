using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.Inventory.Queries;

public sealed record GetDispatchOrdersQuery(DispatchOrderActorDto Actor) : IRequest<Result<DispatchOrderResponseDto>>;
public sealed record ExportDispatchInvoiceQuery(long Id, bool IncludeSellerDetails, DispatchOrderActorDto Actor) : IRequest<Result<DispatchOrderResponseDto>>;
public sealed record GetDispatchReturnTasksQuery(long Id, DispatchOrderActorDto Actor) : IRequest<Result<DispatchOrderResponseDto>>;

public sealed class GetDispatchOrdersQueryHandler(IDispatchOrderRepository orders)
    : IRequestHandler<GetDispatchOrdersQuery, Result<DispatchOrderResponseDto>>
{
    public Task<Result<DispatchOrderResponseDto>> Handle(GetDispatchOrdersQuery request, CancellationToken ct)
    {
        return orders.GetAllAsync(request.Actor, ct);
    }
}

public sealed class ExportDispatchInvoiceQueryHandler(IDispatchOrderRepository orders)
    : IRequestHandler<ExportDispatchInvoiceQuery, Result<DispatchOrderResponseDto>>
{
    public Task<Result<DispatchOrderResponseDto>> Handle(ExportDispatchInvoiceQuery request, CancellationToken ct)
    {
        return orders.ExportInvoiceAsync(request.Id, request.IncludeSellerDetails, request.Actor, ct);
    }
}

public sealed class GetDispatchReturnTasksQueryHandler(IDispatchOrderRepository orders)
    : IRequestHandler<GetDispatchReturnTasksQuery, Result<DispatchOrderResponseDto>>
{
    public Task<Result<DispatchOrderResponseDto>> Handle(GetDispatchReturnTasksQuery request, CancellationToken ct)
    {
        return orders.GetReturnTasksAsync(request.Id, request.Actor, ct);
    }
}
