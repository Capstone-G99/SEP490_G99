using PianoBeauty.Application.Features.Inventory.DTOs;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.Infrastructure.Persistence.Repositories;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;



public sealed record WarehouseArrangementMove(
    long InstrumentId,
    string InstrumentName,
    string SerialNumber,
    long FromLocationId,
        string FromLocationCode,
        long ToLocationId,
        string ToLocationCode);

public sealed record WarehouseArrangementInstrument(
    long InstrumentId,
    string InstrumentName,
    string SerialNumber,
    string Status);

public sealed record WarehouseArrangementCell(
    long LocationId,
    string LocationCode,
    string? LocationName,
    string? Zone,
    string? Aisle,
    string? Rack,
        string? Description,
        bool Blocked,
        WarehouseArrangementInstrument? Instrument);

public static class WarehouseArrangement
{
    public static IEnumerable<long> TaskCells(WarehouseTransferTask task)
    {
        return task.Type == WarehouseTransferTask.ArrangementType
        ? task.Moves.SelectMany(move => new[] { move.FromLocationId, move.ToLocationId })
        : new[] { task.FromLocationId ?? 0, task.ToLocationId };
    }

    private static bool IsCell(WarehouseLocation location)
    {
        return location.IsActive && location.LocationType == "INSTRUMENT"
        && !string.IsNullOrWhiteSpace(location.Rack) && location.Description != "__INSTRUMENT_ROW_PLACEHOLDER__"
        && !InstrumentStorageAvailability.IsLiquidationLocation(location);
    }

    private static bool IsMovable(string status)
    {
        return status is "Available" or "Out-for-repair" or "Repaired";
    }

    public static async Task<List<WarehouseArrangementCell>> ReadCells(
        PianoBeautyDbContext db,
        IEnumerable<WarehouseTransferTask> tasks,
            List<long>? requestedIds,
            CancellationToken ct)
    {
        var query = db.WarehouseLocations
            .AsNoTracking()
            .Where(location => location.IsActive && location.LocationType == "INSTRUMENT");
        if (requestedIds is not null)
        {
            query = query.Where(location => requestedIds.Contains(location.LocationId));
        }

        var locations = (await query.ToListAsync(ct)).Where(IsCell).ToList();
        var locationIds = locations.Select(location => location.LocationId).ToList();
        if (locationIds.Count == 0)
        {
            return [];
        }

        var occupants = (await db.Instruments
            .AsNoTracking()
            .Where(instrument => instrument.LocationId.HasValue && locationIds.Contains(instrument.LocationId.Value))
            .Select(instrument => new
            {
                LocationId = instrument.LocationId!.Value,
                Instrument = new WarehouseArrangementInstrument(
                    instrument.InstrumentId,
                    instrument.Model.Brand.BrandName + " " + instrument.Model.ModelName,
                    instrument.SerialNumber ?? instrument.InventoryNumber,
                        instrument.Status)
            })
                .ToListAsync(ct)).ToLookup(entry => entry.LocationId, entry => entry.Instrument);

        var held = (await InstrumentLocationHolds
            .LocationIds(db)
            .Where(id => locationIds.Contains(id))
            .Concat(db.ReceivingInstruments
                .Where(item => item.LocationId.HasValue && locationIds.Contains(item.LocationId.Value)
                && !item.MaterialisedInstrumentId.HasValue && item.ReceivingRecord.Status != "Cancelled")
                .Select(item => item.LocationId!.Value))
            .Concat(db.Accessories
                .Where(item => item.LocationId.HasValue && locationIds.Contains(item.LocationId.Value) && item.StockQuantity > 0)
                .Select(item => item.LocationId!.Value))
            .Distinct()
                .ToListAsync(ct)).ToHashSet();
        held.UnionWith(tasks.Where(task => task.Status == "Pending").SelectMany(TaskCells));

        return locations
            .Select(location =>
        {
            var items = occupants[location.LocationId].ToList();
            var blocked = held.Contains(location.LocationId) || items.Count > 1 || items.Any(item => !IsMovable(item.Status));
            return new WarehouseArrangementCell(
                location.LocationId,
                location.LocationCode,
                location.LocationName,
                location.Zone,
                location.Aisle,
                location.Rack,
                    location.Description,
                    blocked,
                    items.FirstOrDefault());
        })
            .ToList();
    }

    public static async Task<List<WarehouseArrangementMove>?> Validate(
        PianoBeautyDbContext db,
        IEnumerable<WarehouseTransferTask> tasks,
            IReadOnlyList<WarehouseArrangementRequestMove> moves,
            string mode,
            CancellationToken ct)
    {
        if (moves.Count == 0 || moves.Select(move => move.InstrumentId).Distinct().Count() != moves.Count
            || moves.Select(move => move.FromLocationId).Distinct().Count() != moves.Count
            || moves.Select(move => move.ToLocationId).Distinct().Count() != moves.Count)
        {
            return null;
        }

        var locationIds = moves
            .SelectMany(move => new[] { move.FromLocationId, move.ToLocationId })
            .Distinct()
            .Order()
            .ToList();
        if (db.Database.IsRelational())
        {
            var repository = new WarehouseLocationRepository(db);
            foreach (var id in locationIds)
            {
                await repository.GetByIdForUpdateAsync(id, ct);
            }
        }

        var cells = await ReadCells(db, tasks, locationIds, ct);
        if (cells.Count != locationIds.Count || cells.Any(cell => cell.Blocked)
            || cells
                .Select(cell => (Normalize(cell.Zone), Normalize(cell.Aisle)))
                .Distinct()
                .Count() != 1)
        {
            return null;
        }

        var byId = cells.ToDictionary(cell => cell.LocationId);
        var fromById = moves.ToDictionary(move => move.FromLocationId);
        var result = new List<WarehouseArrangementMove>();
        foreach (var move in moves)
        {
            var from = byId[move.FromLocationId];
            var to = byId[move.ToLocationId];
            var instrument = from.Instrument;
            if (from.LocationId == to.LocationId || instrument is null || instrument.InstrumentId != move.InstrumentId)
            {
                return null;
            }

            if (to.Instrument is not null && (mode == "SMART"
                            || !fromById.TryGetValue(to.LocationId, out var reverse) || reverse.ToLocationId != from.LocationId))
            {
                return null;
            }

            result.Add(new WarehouseArrangementMove(
                move.InstrumentId,
                instrument.InstrumentName,
                            instrument.SerialNumber,
                                from.LocationId,
                                from.LocationCode,
                                to.LocationId,
                                to.LocationCode));
        }
        return result;
    }

    private static string Normalize(string? name)
    {
        return (name ?? "").Trim().ToUpperInvariant();
    }

    public static async Task Apply(
        PianoBeautyDbContext db,
        WarehouseTransferTask task,
        long staffId,
        DateTime now,
        CancellationToken ct)
    {
        var ids = task.Moves.Select(move => move.InstrumentId).ToList();
        var instruments = await db.Instruments
            .AsTracking()
            .Where(item => ids.Contains(item.InstrumentId))
            .ToDictionaryAsync(item => item.InstrumentId, ct);
        foreach (var move in task.Moves)
        {
            var instrument = instruments[move.InstrumentId];
            instrument.LocationId = move.ToLocationId;
            instrument.UpdatedAt = now;
            var notes = $"{task.TaskId}: {move.FromLocationCode} -> {move.ToLocationCode}";
            db.InventoryTransactions.AddRange(new InventoryTransaction
            {
                InstrumentId = move.InstrumentId,
                TransactionType = "TransferOut",
                FromLocationId = move.FromLocationId,
                ReferenceType = "WarehouseArrangement",
                PerformedBy = staffId,
                TransactionDate = now,
                Notes = notes
            }, new InventoryTransaction
            {
                InstrumentId = move.InstrumentId,
                TransactionType = "TransferIn",
                ToLocationId = move.ToLocationId,
                ReferenceType = "WarehouseArrangement",
                PerformedBy = staffId,
                TransactionDate = now,
                Notes = notes
            });
        }
    }
}
