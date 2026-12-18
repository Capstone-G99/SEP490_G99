using Microsoft.EntityFrameworkCore;
using PianoBeauty.Infrastructure.Persistence.Repositories;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

public static class InstrumentStorageAvailability
{
    public static bool IsLiquidationLocation(WarehouseLocation location)
    {
        return location.IsActive && location.LocationType == "INSTRUMENT"
        && (location.LocationCode?.StartsWith("TL-", StringComparison.OrdinalIgnoreCase) == true
            || (string.IsNullOrWhiteSpace(location.Rack) && location.LocationCode?.StartsWith("TL", StringComparison.OrdinalIgnoreCase) == true)
            || new[] { location.Zone, location.Description, location.Aisle, location.LocationName }.Any(text =>
                text?.Contains("thanh lý", StringComparison.OrdinalIgnoreCase) == true
                || text?.Contains("thanh ly", StringComparison.OrdinalIgnoreCase) == true
                || text?.Contains("liquidation", StringComparison.OrdinalIgnoreCase) == true));
    }

    public static async Task<WarehouseLocation?> FindLiquidationDestination(PianoBeautyDbContext db, Instrument instrument, CancellationToken ct)
    {
        var locations = await db.WarehouseLocations
            .Where(location => location.IsActive && location.LocationType == "INSTRUMENT")
            .ToListAsync(ct);
        var candidates = locations
            .Where(IsLiquidationLocation)
            .OrderByDescending(location => location.LocationId == instrument.LocationId)
            .ThenByDescending(location => string.IsNullOrWhiteSpace(location.Rack))
            .ThenBy(location => location.LocationId);
        foreach (var candidate in candidates)
        {
            var location = db.Database.IsRelational()
                ? await new WarehouseLocationRepository(db).GetByIdForUpdateAsync(candidate.LocationId, ct)
                : candidate;
            if (location == null || !IsLiquidationLocation(location)
                || await InstrumentLocationHolds
                    .LocationIds(db, instrument.InstrumentId)
                    .AnyAsync(id => id == location.LocationId, ct))
            {
                continue;
            }

            if (location.LocationId == instrument.LocationId || string.IsNullOrWhiteSpace(location.Rack)
                            || !await IsOccupied(db, location.LocationId, ct))
            {
                return location;
            }
        }
        return null;
    }

    public static async Task<bool> IsHeldByAnother(
        PianoBeautyDbContext db,
        long locationId,
        long instrumentId,
        CancellationToken ct)
    {
        if (db.Database.IsRelational() && db.Database.CurrentTransaction != null)
        {
            await new WarehouseLocationRepository(db).GetByIdForUpdateAsync(locationId, ct);
        }

        return await InstrumentLocationHolds
            .LocationIds(db, instrumentId)
            .AnyAsync(id => id == locationId, ct);
    }

    // Receiving lines reserve cells before the instruments are materialised.
    public static async Task<bool> IsOccupied(PianoBeautyDbContext db, long locationId, CancellationToken ct)
    {
        if (db.Database.IsRelational() && db.Database.CurrentTransaction != null)
        {
            await new WarehouseLocationRepository(db).GetByIdForUpdateAsync(locationId, ct);
        }

        return (await new InstrumentRepository(db).GetOccupiedLocationIdsAsync([locationId], cancellationToken: ct)).Count > 0
                    || await db.ReceivingInstruments.AnyAsync(i => i.LocationId == locationId
                        && !i.MaterialisedInstrumentId.HasValue && i.ReceivingRecord.Status != "Cancelled", ct);
    }
}
