using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Repairs.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.API.Authorization;

internal static class RepairAssignmentAccess
{
    public static async Task<IActionResult?> CheckWriteAsync(
        ClaimsPrincipal user,
        ISender sender,
        RepairTarget target,
            long id,
            CancellationToken ct)
    {
        if (!user.IsInRole("REPAIR_TECHNICIAN"))
        {
            return null;
        }

        var access = await sender.Send(new GetRepairWriteAccessQuery(target, id), ct);
        if (access == RepairWriteAccess.Forbidden)
        {
            return new ForbidResult();
        }

        return access == RepairWriteAccess.Overdue
                    ? new ConflictObjectResult(new
                    {
                        error = new
                        {
                            message = RepairOrder.OverdueMessage
                        }
                    })
                    : null;
    }
}
