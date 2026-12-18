using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Models;

public static class OutboundRepairReadiness
{
    public static bool IsReady(OutboundOrder order, IEnumerable<RepairOrder> repairs)
    {
        var statuses = repairs.ToDictionary(repair => repair.RepairOrderId, repair => repair.Status);
        return order.Items
            .Where(item => !item.ReplacedByItemId.HasValue
                && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true
                && item.RepairOrderId.HasValue)
            .All(item => statuses.TryGetValue(item.RepairOrderId!.Value, out var status)
                && status is "COMPLETED" or "UNREPAIRABLE");
    }
}
