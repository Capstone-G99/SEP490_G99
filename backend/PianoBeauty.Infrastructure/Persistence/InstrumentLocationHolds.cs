using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

public static class InstrumentLocationHolds
{
    internal static IQueryable<RepairOrder> ActiveRepairs(PianoBeautyDbContext db)
    {
        return db.RepairOrders.Where(order => order.Status == "INSPECTING" || order.Status == "PENDING_REVIEW"
            || order.Status == "APPROVED" || order.Status == "IN_PROGRESS" || order.Status == "PENDING_QA");
    }

    internal static IQueryable<InventoryTransaction> RepairEntries(PianoBeautyDbContext db)
    {
        return from movement in db.InventoryTransactions
               join order in ActiveRepairs(db) on movement.ReferenceId equals (long?)order.RepairOrderId
               where movement.ReferenceType == "RepairOrder" && movement.TransactionType == "RepairWorkspaceIn"
                   && movement.InstrumentId == order.InstrumentId
                   && movement.FromLocationId.HasValue && movement.FromLocation!.LocationType == "INSTRUMENT"
               select movement;
    }

    internal static IQueryable<OutboundOrderItem> OutboundItems(PianoBeautyDbContext db)
    {
        return db.OutboundOrderItems.Where(item => !item.ReplacedByItemId.HasValue
            && item.Instrument.Status != "Lost" && item.Instrument.Status != "Sold" && item.Instrument.Status != "Scrapped"
            && (item.Status == "restock_pending"
                || (item.Status == "pass" && (item.OutboundOrder.Status == "PendingDispatch"
                    || (!item.WasIssued && (item.OutboundOrder.Status == "Assigned" || item.OutboundOrder.Status == "Picking"
                        || item.OutboundOrder.Status == "Inspected" || item.OutboundOrder.Status == "Cancelled"))))));
    }

    public static IQueryable<long> LocationIds(PianoBeautyDbContext db, long? excludeInstrumentId = null)
    {
        return RepairEntries(db)
            .Where(movement => !excludeInstrumentId.HasValue || movement.InstrumentId != excludeInstrumentId)
            .Select(movement => movement.FromLocationId!.Value)
            .Concat(OutboundItems(db)
                .Where(item => !excludeInstrumentId.HasValue || item.InstrumentId != excludeInstrumentId)
                .Select(item => item.FromLocationId));
    }
}
