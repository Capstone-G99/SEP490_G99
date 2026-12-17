using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Repairs.Queries;

public sealed record TechnicianAccess(bool Assigned, bool Overdue);
public sealed record GetTechnicianAccessQuery(long OrderId) : IRequest<TechnicianAccess>;

public sealed class GetTechnicianAccessQueryHandler(IRepairOrderRepository orders, ICurrentUserService actor)
    : IRequestHandler<GetTechnicianAccessQuery, TechnicianAccess>
{
    public async Task<TechnicianAccess> Handle(GetTechnicianAccessQuery request, CancellationToken ct)
    {
        var order = await orders.GetByIdAsync(request.OrderId, ct);
        return new(order?.IsAssignedTo(actor.UserId) == true, order?.IsOverdue(DateTime.UtcNow) == true);
    }
}
