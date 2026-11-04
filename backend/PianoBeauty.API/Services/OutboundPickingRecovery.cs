using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.Services;

public sealed class OutboundPickingRecovery(PianoBeautyDbContext db, ILogger? logger = null)
{
    public async Task<int> RunAsync(CancellationToken ct = default)
    {
        var orders = await db.OutboundOrders.Include(order => order.Items)
            .Where(order => order.Status == "Assigned" && order.DispatchOrder == null
                && !order.Items.Any(item => item.WasIssued) && order.Items.Any(item => item.Notes != null
                && item.Notes.Contains("[REMOVED_FROM_HANDOVER]")))
            .ToListAsync(ct);
        var count = 0;
        foreach (var order in orders)
        {
            var ids = order.Items.Where(item => item.RepairOrderId.HasValue)
                .Select(item => item.RepairOrderId!.Value).Distinct().ToList();
            var repairs = await db.RepairOrders.Where(repair => ids.Contains(repair.RepairOrderId)).ToListAsync(ct);
            if (!OutboundRepairReadiness.IsReady(order, repairs)) continue;
            var handover = await db.OrderHandovers.SingleOrDefaultAsync(h => h.OutboundOrderId == order.OutboundOrderId, ct);
            if (handover == null || handover.Status == "CANCELLED") continue;
            order.Status = "Picking";
            order.UpdatedAt = DateTime.UtcNow;
            order.Revision++;
            handover.Status = "PICKING";
            handover.UpdatedAt = order.UpdatedAt;
            count++;
        }
        if (count > 0) await db.SaveChangesAsync(ct);
        foreach (var order in orders.Where(order => order.Status == "Picking"))
            logger?.LogInformation("Released outbound order {OrderId} for warehouse picking after product removal", order.OutboundOrderId);
        return count;
    }
}
