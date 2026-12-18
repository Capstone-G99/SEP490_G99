using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

public static class RepairWorkspaceLocation
{
    private const string Entry = "RepairWorkspaceIn";
    private const string Exit = "RepairWorkspaceOut";
    private const string Reference = "RepairOrder";

    public static async Task EnterAsync(
        PianoBeautyDbContext db,
        Instrument instrument,
        RepairOrder order,
        long performedBy,
            CancellationToken ct)
    {
        var fromId = await LockCurrentLocationAsync(db, instrument, ct);
        if (fromId.HasValue && db.Database.IsRelational())
        {
            await new Repositories.WarehouseLocationRepository(db).GetByIdForUpdateAsync(fromId.Value, ct);
        }

        var modelName = await db.InstrumentModels
            .Where(m => m.ModelId == instrument.ModelId)
                    .Select(m => m.ModelName)
                        .SingleOrDefaultAsync(ct);
        var electric = IsElectric(modelName) ?? IsElectric(await db.InstrumentTypes
            .Where(t => t.InstrumentTypeId == instrument.InstrumentTypeId)
            .Select(t => t.TypeName)
                .SingleOrDefaultAsync(ct)) ?? false;
        var code = electric ? "WORK_ELECTRIC" : "WORK_ACOUSTIC";
        var name = electric ? "Khu vực sửa đàn điện" : "Khu vực sửa đàn cơ";
        var type = WarehouseLocation.RepairWorkspaceType;
        var target = await db.WarehouseLocations.SingleOrDefaultAsync(l => l.LocationCode == code, ct);
        if (target is null)
        {
            if (db.Database.IsRelational())
            {
                await db.Database.ExecuteSqlInterpolatedAsync($"""
                    INSERT INTO `WarehouseLocations` (`LocationCode`, `LocationName`, `Zone`, `LocationType`, `IsActive`)
                    VALUES ({code}, {name}, {name}, {type}, TRUE)
                    ON DUPLICATE KEY UPDATE `LocationCode` = `LocationCode`
                    """, ct);
                target = (await db.WarehouseLocations
                    .FromSqlInterpolated($"""
                    SELECT * FROM `WarehouseLocations` WHERE `LocationCode` = {code} FOR UPDATE
                    """)
                        .ToListAsync(ct)).Single();
            }
            else
            {
                target = new WarehouseLocation { LocationCode = code, LocationName = name, Zone = name, LocationType = type, IsActive = true };
                db.WarehouseLocations.Add(target);
            }
        }
        if (target.LocationType != type || !target.IsActive)
        {
            throw new PianoBeauty.Domain.BusinessRuleException($"Không thể sử dụng {name} làm vị trí sửa chữa.");
        }

        instrument.Location = target;
        if (fromId != target.LocationId)
        {
            RecordMovement(
                db,
                instrument,
                order,
                performedBy,
                Entry,
                fromId,
                target,
                $"Chuyển đàn đến {name} để kiểm định và sửa chữa.");
        }
    }

    public static async Task LeaveAsync(
        PianoBeautyDbContext db,
        Instrument instrument,
        RepairOrder order,
        long performedBy,
            CancellationToken ct)
    {
        var currentId = await LockCurrentLocationAsync(db, instrument, ct);
        if (currentId == null || !await db.WarehouseLocations.AnyAsync(l => l.LocationId == currentId
                && l.LocationType == WarehouseLocation.RepairWorkspaceType, ct))
        {
            return;
        }

        var originalId = await db.InventoryTransactions
            .Where(t => t.InstrumentId == instrument.InstrumentId && t.ReferenceType == Reference
                && t.ReferenceId == order.RepairOrderId && t.TransactionType == Entry)
            .OrderBy(t => t.InventoryTransactionId)
                .Select(t => t.FromLocationId)
                .FirstOrDefaultAsync(ct);
        var original = originalId.HasValue ? await FindAvailableStorageAsync(db, originalId.Value, ct) : null;
        if (original != null && await InstrumentLocationHolds
            .LocationIds(db, instrument.InstrumentId)
                .AnyAsync(id => id == original.LocationId, ct))
        {
            original = null;
        }

        instrument.Location = original;
        instrument.LocationId = original?.LocationId;
        RecordMovement(
            db,
            instrument,
            order,
            performedBy,
            Exit,
            currentId,
            original,
            original != null ? "Trả đàn về vị trí lưu kho ban đầu." : "Đàn rời khu sửa chữa, chờ bố trí vị trí lưu kho.");
    }

    private static async Task<long?> LockCurrentLocationAsync(PianoBeautyDbContext db, Instrument instrument, CancellationToken ct)
    {
        if (!db.Database.IsRelational())
        {
            return instrument.LocationId;
        }

        var instruments = await db.Instruments
            .FromSqlInterpolated($"""
            SELECT * FROM `Instruments` WHERE `InstrumentId` = {instrument.InstrumentId} FOR UPDATE
            """)
                .AsNoTracking()
                .ToListAsync(ct);
        return instruments.Single().LocationId;
    }

    private static async Task<WarehouseLocation?> FindAvailableStorageAsync(PianoBeautyDbContext db, long id, CancellationToken ct)
    {
        if (db.Database.IsRelational())
        {
            var locations = await db.WarehouseLocations
                .FromSqlInterpolated($"""
                SELECT l.* FROM `WarehouseLocations` l
                WHERE l.`LocationId` = {id} AND l.`IsActive` = TRUE AND l.`LocationType` = 'INSTRUMENT'
                  AND NOT EXISTS (SELECT 1 FROM `Instruments` i WHERE i.`LocationId` = l.`LocationId` FOR UPDATE)
                  AND NOT EXISTS (SELECT 1 FROM `ReceivingInstruments` ri
                    JOIN `ReceivingRecords` r ON r.`ReceivingRecordId` = ri.`ReceivingRecordId`
                    WHERE ri.`LocationId` = l.`LocationId` AND ri.`MaterialisedInstrumentId` IS NULL
                      AND r.`Status` <> 'Cancelled' FOR UPDATE)
                FOR UPDATE
                """)
                    .ToListAsync(ct);
            return locations.SingleOrDefault();
        }

        return await db.WarehouseLocations.SingleOrDefaultAsync(l => l.LocationId == id && l.IsActive
            && l.LocationType == "INSTRUMENT" && !db.Instruments.Any(i => i.LocationId == id)
            && !db.ReceivingInstruments.Any(i => i.LocationId == id && i.MaterialisedInstrumentId == null
                && i.ReceivingRecord.Status != "Cancelled"), ct);
    }

    private static bool? IsElectric(string? name)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            return null;
        }

        if (name.Contains("Electric", StringComparison.OrdinalIgnoreCase)
                    || name.Contains("Digital", StringComparison.OrdinalIgnoreCase)
                    || name.Contains("Đàn điện", StringComparison.OrdinalIgnoreCase))
        {
            return true;
        }

        if (name.Contains("Upright", StringComparison.OrdinalIgnoreCase)
                    || name.Contains("Acoustic", StringComparison.OrdinalIgnoreCase)
                    || name.Contains("Đàn cơ", StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        return null;
    }

    private static void RecordMovement(
        PianoBeautyDbContext db,
        Instrument instrument,
        RepairOrder order,
        long performedBy,
            string type,
            long? fromId,
            WarehouseLocation? target,
            string notes)
    {
        db.InventoryTransactions.Add(new InventoryTransaction
        {
            InstrumentId = instrument.InstrumentId,
            TransactionType = type,
            FromLocationId = fromId,
            ToLocation = target,
            ReferenceType = Reference,
            ReferenceId = order.RepairOrderId,
            PerformedBy = performedBy,
            TransactionDate = DateTime.UtcNow,
            Notes = notes
        });
    }
}
