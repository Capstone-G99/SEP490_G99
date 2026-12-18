using MediatR;
using PianoBeauty.Application.Common.Interfaces;

namespace PianoBeauty.Application.Features.Repairs.Queries;

public enum RepairWriteAccess
{
    Forbidden, Overdue, Allowed
}
public sealed record GetRepairWriteAccessQuery(RepairTarget Target, long Id) : IRequest<RepairWriteAccess>;

public sealed class GetRepairWriteAccessQueryHandler(IRepairAccessRepository orders, ICurrentUserService actor)
    : IRequestHandler<GetRepairWriteAccessQuery, RepairWriteAccess>
{
    public async Task<RepairWriteAccess> Handle(GetRepairWriteAccessQuery request, CancellationToken ct)
    {
        var order = await orders.FindOrderAsync(request.Target, request.Id, ct);
        // Existing detail and part writes also support legacy orders without an assignment.
        if (request.Target != RepairTarget.Order && order?.AssignmentItem == null)
        {
            return RepairWriteAccess.Allowed;
        }

        if (order?.IsAssignedTo(actor.UserId) != true)
        {
            return RepairWriteAccess.Forbidden;
        }

        return order.IsOverdue(DateTime.UtcNow) ? RepairWriteAccess.Overdue : RepairWriteAccess.Allowed;
    }
}
