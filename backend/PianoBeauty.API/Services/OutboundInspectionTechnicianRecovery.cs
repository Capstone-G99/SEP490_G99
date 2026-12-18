using Microsoft.EntityFrameworkCore;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.Services;

// Repairs replacement inspection tasks created by the legacy Sale edit flow.
// That flow incorrectly used the Sale actor as RepairOrder.TechnicianId when
// TechnicianId was omitted from the update request.
public sealed class OutboundInspectionTechnicianRecovery(PianoBeautyDbContext db, ILogger? logger = null)
{
    private static bool IsTechnician(string? roleCode)
    {
        return roleCode is "REPAIR_TECHNICIAN" or "TECHNICIAN";
    }

    public async Task<int> RunAsync(CancellationToken ct = default)
    {
        var orders = await db.OutboundOrders
            .Include(order => order.Items)
            .Where(order => order.Items.Any(item => item.RepairOrderId.HasValue))
            .ToListAsync(ct);
        var allRepairIds = orders
            .SelectMany(order => order.Items)
            .Where(item => item.RepairOrderId.HasValue)
            .Select(item => item.RepairOrderId!.Value)
            .Distinct()
            .ToList();
        var repairsById = (await db.RepairOrders
            .Include(repair => repair.Technician)
                .ThenInclude(user => user.Role)
            .Where(repair => allRepairIds.Contains(repair.RepairOrderId))
            .ToListAsync(ct))
            .ToDictionary(repair => repair.RepairOrderId);
        var updated = 0;

        foreach (var order in orders)
        {
            var repairIds = order.Items
                .Where(item => item.RepairOrderId.HasValue)
                .Select(item => item.RepairOrderId!.Value)
                .Distinct()
                .ToList();
            var repairs = repairIds
                .Select(id => repairsById.GetValueOrDefault(id))
                .OfType<PianoBeauty.Domain.Entities.RepairOrder>()
                .ToList();

            var inheritedTechnicianId = repairs
                .Where(repair => IsTechnician(repair.Technician?.Role?.RoleCode))
                .OrderByDescending(repair => repair.CreatedAt)
                .Select(repair => (long?)repair.TechnicianId)
                .FirstOrDefault();
            if (!inheritedTechnicianId.HasValue)
            {
                continue;
            }

            var activeRepairIds = order.Items
                .Where(item => !item.ReplacedByItemId.HasValue
                    && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true
                    && item.RepairOrderId.HasValue)
                .Select(item => item.RepairOrderId!.Value)
                .ToHashSet();
            foreach (var repair in repairs.Where(repair => activeRepairIds.Contains(repair.RepairOrderId)
                && repair.Status == "PENDING"
                && !IsTechnician(repair.Technician?.Role?.RoleCode)))
            {
                repair.TechnicianId = inheritedTechnicianId.Value;
                repair.UpdatedAt = DateTime.UtcNow;
                updated++;
                logger?.LogInformation(
                    "Reassigned outbound inspection repair {RepairOrderId} to technician {TechnicianId}",
                    repair.RepairOrderId,
                        inheritedTechnicianId.Value);
            }
        }

        if (updated > 0)
        {
            await db.SaveChangesAsync(ct);
        }

        return updated;
    }
}
