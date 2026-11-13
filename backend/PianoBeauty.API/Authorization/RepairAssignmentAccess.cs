using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.API.Authorization;

internal static class RepairAssignmentAccess
{
    public static async Task<IActionResult?> CheckWriteAsync(ClaimsPrincipal user, long? technicianId,
        IQueryable<RepairOrder> targetOrder, CancellationToken ct)
    {
        if (!user.IsInRole("REPAIR_TECHNICIAN")) return null;

        var order = await targetOrder.AsNoTracking().Include(o => o.AssignmentItem).ThenInclude(item => item!.Assignment)
            .SingleOrDefaultAsync(ct);
        if (order?.AssignmentItem == null) return null;
        if (!order.IsAssignedTo(technicianId)) return new ForbidResult();
        return order.IsOverdue(DateTime.UtcNow)
            ? new ConflictObjectResult(new { error = new { message = RepairOrder.OverdueMessage } })
            : null;
    }
}
