using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public class WarehouseLocationRepository : IWarehouseLocationRepository
{
    private readonly PianoBeautyDbContext _context;

    public WarehouseLocationRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<WarehouseLocation?> GetByIdAsync(long id)
    {
        return await _context.WarehouseLocations.FindAsync(id);
    }

    public async Task<WarehouseLocation?> GetByIdWithWarehouseAsync(long id)
    {
        return await _context.WarehouseLocations
            .FirstOrDefaultAsync(l => l.LocationId == id);
    }

    public async Task<IReadOnlyList<WarehouseLocation>> GetAllAsync()
    {
        return await _context.WarehouseLocations
            .Where(l => l.IsActive)
            .OrderBy(l => l.LocationCode)
            .ToListAsync();
    }

    public async Task<IReadOnlyList<WarehouseLocation>> GetByStatusAsync(bool isActive)
    {
        return await _context.WarehouseLocations
            .Where(l => l.IsActive == isActive)
            .OrderBy(l => l.LocationCode)
            .ToListAsync();
    }

    public async Task<IReadOnlyList<WarehouseLocation>> GetByWarehouseIdAsync(long warehouseId)
    {
        return await GetAllAsync();
    }

    public async Task<IReadOnlyList<WarehouseLocation>> GetByWarehouseIdAndStatusAsync(long warehouseId, bool isActive)
    {
        return await GetByStatusAsync(isActive);
    }

    public async Task<IReadOnlyList<(WarehouseLocation Location, int InstrumentCount, int BoxCount)>> GetWithCountAsync()
    {
        var result = await _context.WarehouseLocations
            .Where(l => l.IsActive)
            .Select(l => new
            {
                Location = l,
                InstrumentCount = _context.Instruments.Count(i => i.LocationId == l.LocationId)
                    + _context.ReceivingInstruments.Count(ri => ri.LocationId == l.LocationId 
                        && !ri.MaterialisedInstrumentId.HasValue 
                        && ri.ReceivingRecord.Status != "Cancelled"),
                BoxCount = _context.ReceivingQuantityEntries.Count(e => e.LocationId == l.LocationId 
                    && e.ReceivingRecord.Status != "Cancelled")
            })
            .OrderBy(x => x.InstrumentCount)
            .ThenBy(x => x.Location.LocationCode)
            .ToListAsync();

        return result.Select(x => (x.Location, x.InstrumentCount, x.BoxCount)).ToList();
    }

    public async Task<IReadOnlyList<(WarehouseLocation Location, int InstrumentCount, int BoxCount)>> GetByWarehouseIdWithCountAsync(long warehouseId)
    {
        return await GetWithCountAsync();
    }

    public async Task<WarehouseLocation> AddAsync(WarehouseLocation location)
    {
        _context.WarehouseLocations.Add(location);
        await _context.SaveChangesAsync();
        return location;
    }

    public async Task UpdateAsync(WarehouseLocation location)
    {
        _context.WarehouseLocations.Update(location);
        await _context.SaveChangesAsync();
    }

    public async Task<bool> ExistsAsync(long id)
    {
        return await _context.WarehouseLocations.AnyAsync(l => l.LocationId == id);
    }

    public async Task<bool> ExistsByCodeAsync(string code, long? excludeId = null)
    {
        var query = _context.WarehouseLocations
            .Where(l => l.LocationCode == code);
        if (excludeId.HasValue)
        {
            query = query.Where(l => l.LocationId != excludeId.Value);
        }
        return await query.AnyAsync();
    }

    public async Task<bool> ExistsByWarehouseAndCodeAsync(long warehouseId, string code, long? excludeId = null)
    {
        return await ExistsByCodeAsync(code, excludeId);
    }

    public async Task<int> CountAsync()
    {
        return await _context.WarehouseLocations.CountAsync();
    }

    public async Task<IReadOnlyList<(long LocationId, string ContainerName, long ReceivingRecordId, string? ReceivingCode, int Quantity, string? ItemName, DateTime ReceivedAt)>> GetContainersByLocationIdsAsync(
        IEnumerable<long> locationIds,
        CancellationToken cancellationToken = default)
    {
        var ids = locationIds.ToList();
        if (ids.Count == 0)
        {
            return Array.Empty<(long, string, long, string?, int, string?, DateTime)>();
        }

        var entries = await _context.ReceivingQuantityEntries
            .Where(e => e.LocationId != null && ids.Contains(e.LocationId.Value))
            .Include(e => e.ReceivingRecord)
            .OrderByDescending(e => e.ReceivedAt)
            .Select(e => new
            {
                LocationId = e.LocationId!.Value,
                ContainerName = e.ContainerName,
                ReceivingRecordId = e.ReceivingRecordId,
                ReceivingCode = e.ReceivingRecord != null ? e.ReceivingRecord.ReceivingCode : null,
                Quantity = e.Quantity,
                ItemName = e.InstrumentName,
                ReceivedAt = e.ReceivedAt
            })
            .ToListAsync(cancellationToken);

        return entries.Select(e => (
            e.LocationId,
            e.ContainerName,
            e.ReceivingRecordId,
            e.ReceivingCode,
            e.Quantity,
            (string?)e.ItemName,
            e.ReceivedAt)).ToList();
    }
}
