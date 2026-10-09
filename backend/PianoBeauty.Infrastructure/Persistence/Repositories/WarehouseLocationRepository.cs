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
            .Include(l => l.Warehouse)
            .FirstOrDefaultAsync(l => l.LocationId == id);
    }

    public async Task<IReadOnlyList<WarehouseLocation>> GetAllAsync()
    {
        return await _context.WarehouseLocations
            .Include(l => l.Warehouse)
            .OrderBy(l => l.Warehouse!.WarehouseName)
            .ThenBy(l => l.LocationCode)
            .ToListAsync();
    }

    public async Task<IReadOnlyList<WarehouseLocation>> GetByWarehouseIdAsync(long warehouseId)
    {
        return await _context.WarehouseLocations
            .Where(l => l.WarehouseId == warehouseId)
            .OrderBy(l => l.LocationCode)
            .ToListAsync();
    }

    public async Task<IReadOnlyList<WarehouseLocation>> GetByWarehouseIdAndStatusAsync(long warehouseId, bool isActive)
    {
        return await _context.WarehouseLocations
            .Where(l => l.WarehouseId == warehouseId && l.IsActive == isActive)
            .OrderBy(l => l.LocationCode)
            .ToListAsync();
    }

    /// <summary>
    /// Lấy locations theo kho, có kèm số lượng Instrument đang cất tại mỗi vị trí.
    /// Sort tăng dần theo số lượng (ít nhất trước) → gợi ý chỗ trống nhiều.
    /// </summary>
    public async Task<IReadOnlyList<(WarehouseLocation Location, int InstrumentCount)>> GetByWarehouseIdWithCountAsync(long warehouseId)
    {
        var result = await _context.WarehouseLocations
            .Where(l => l.WarehouseId == warehouseId && l.IsActive)
            .Select(l => new
            {
                Location = l,
                InstrumentCount = _context.Instruments.Count(i => i.LocationId == l.LocationId)
            })
            .OrderBy(x => x.InstrumentCount)
            .ThenBy(x => x.Location.LocationCode)
            .ToListAsync();

        return result.Select(x => (x.Location, x.InstrumentCount)).ToList();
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

    public async Task<bool> ExistsByWarehouseAndCodeAsync(long warehouseId, string code, long? excludeId = null)
    {
        var query = _context.WarehouseLocations
            .Where(l => l.WarehouseId == warehouseId && l.LocationCode == code);
        if (excludeId.HasValue)
        {
            query = query.Where(l => l.LocationId != excludeId.Value);
        }
        return await query.AnyAsync();
    }

    public async Task<int> CountAsync()
    {
        return await _context.WarehouseLocations.CountAsync();
    }
}
