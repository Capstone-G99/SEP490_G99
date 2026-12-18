using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

public static class WarehouseLocationOccupancy
{
    public static async Task<bool> HasStockOrPendingMovementAsync(
        PianoBeautyDbContext db,
            IEnumerable<long> locationIds,
            CancellationToken ct = default)
    {
        var ids = locationIds.Distinct().ToList();
        if (ids.Count == 0)
        {
            return false;
        }

        return await db.Instruments.AnyAsync(i => i.LocationId.HasValue && ids.Contains(i.LocationId.Value), ct)
            || await InstrumentLocationHolds
                .LocationIds(db)
                .AnyAsync(id => ids.Contains(id), ct)
            || await db.Accessories.AnyAsync(a => a.LocationId.HasValue && ids.Contains(a.LocationId.Value) && a.StockQuantity > 0, ct)
            || await db.SparePartLots.AnyAsync(l => l.LocationId.HasValue && ids.Contains(l.LocationId.Value) && l.RemainingQuantity > 0, ct)
            || await db.SpareParts.AnyAsync(p => p.LocationId.HasValue && ids.Contains(p.LocationId.Value)
                && p.StockQuantity > (db.SparePartLots
                    .Where(l => l.SparePartId == p.SparePartId)
                    .Sum(l => (int?)l.RemainingQuantity) ?? 0), ct)
            || await db.ReceivingInstruments.AnyAsync(i => i.LocationId.HasValue && ids.Contains(i.LocationId.Value)
                && i.ReceivingRecord.Status != ReceivingRecordStatus.Completed && i.ReceivingRecord.Status != ReceivingRecordStatus.Cancelled, ct)
            || await db.ReceivingQuantityEntries.AnyAsync(e => e.LocationId.HasValue && ids.Contains(e.LocationId.Value)
                && e.ReceivingRecord.Status != ReceivingRecordStatus.Completed && e.ReceivingRecord.Status != ReceivingRecordStatus.Cancelled, ct)
            || await db.RepairMaterialAllocations.AnyAsync(a => a.Lot.LocationId.HasValue && ids.Contains(a.Lot.LocationId.Value)
                && a.UsedQuantity == null, ct);
    }
}
