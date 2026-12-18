using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.Inventory.Commands;

public enum OutboundUpdateAccess
{
    Denied, Missing, Allowed
}

public sealed record PrepareOutboundUpdateCommand(
    long Id,
    UpdateOutboundOrderDto Dto,
    bool IsOwner,
        bool IsSale,
        bool IsStaffOrTech) : IRequest<OutboundUpdateAccess>;

public sealed class PrepareOutboundUpdateCommandHandler(IOutboundOrderRepository orders, ICurrentUserService actor)
    : IRequestHandler<PrepareOutboundUpdateCommand, OutboundUpdateAccess>
{
    public async Task<OutboundUpdateAccess> Handle(PrepareOutboundUpdateCommand request, CancellationToken cancellationToken)
    {
        var dto = request.Dto;
        var status = dto.Status.Trim().ToUpperInvariant();
        var order = await orders.GetByIdAsync(request.Id, cancellationToken);
        if (order is null)
        {
            return OutboundUpdateAccess.Missing;
        }

        if (status == "COMPLETED" && !request.IsOwner)
        {
            return OutboundUpdateAccess.Denied;
        }

        if (status == "CANCELLED" && !request.IsOwner && !request.IsSale)
        {
            return OutboundUpdateAccess.Denied;
        }

        if (request.IsSale)
        {
            // Sale may revise their own order until delivery starts. Status
            // changes caused by adding/removing instruments are decided by the
            // application handler from the authoritative current status.
            if (!actor.UserId.HasValue || order.CreatedBy != actor.UserId.Value)
            {
                return OutboundUpdateAccess.Denied;
            }

            var editableStatuses = new[] { "PendingReview", "Assigned", "Picking", "Inspected", "PendingDispatch" };
            if (!editableStatuses.Contains(order.Status, StringComparer.OrdinalIgnoreCase))
            {
                return OutboundUpdateAccess.Denied;
            }

            // Sale may cancel their own order. For ordinary content edits, the
            // modal can hold a stale display status while Manager changes the
            // workflow, so preserve the authoritative server status.
            if (status != "CANCELLED")
            {
                dto.Status = order.Status;
            }

            dto.AssignedTo = null;
            dto.TechnicianId = null;
        }
        else if (!request.IsOwner)
        {
            if (!request.IsStaffOrTech && order.AssignedTo != actor.UserId)
            {
                return OutboundUpdateAccess.Denied;
            }

            if (dto.InstrumentIds != null)
            {
                return OutboundUpdateAccess.Denied;
            }

            if (order.Status == "Inspected" && status != "INSPECTED")
            {
                return OutboundUpdateAccess.Denied;
            }
        }
        return OutboundUpdateAccess.Allowed;
    }
}
