using Microsoft.EntityFrameworkCore;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.Infrastructure.Persistence.Repositories;

namespace PianoBeauty.API.Services;

public static class InstrumentStorageAvailability
{
    // Receiving lines reserve cells before the instruments are materialised.
    public static async Task<bool> IsOccupied(PianoBeautyDbContext db, long locationId, CancellationToken ct)
    {
        if (db.Database.IsRelational() && db.Database.CurrentTransaction != null)
            await new WarehouseLocationRepository(db).GetByIdForUpdateAsync(locationId, ct);
        return await db.Instruments.AnyAsync(i => i.LocationId == locationId, ct)
            || await db.ReceivingInstruments.AnyAsync(i => i.LocationId == locationId
                && !i.MaterialisedInstrumentId.HasValue && i.ReceivingRecord.Status != "Cancelled", ct);
    }
}
