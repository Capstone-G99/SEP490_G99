using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public class WarehouseRepository : IWarehouseRepository
{
    private readonly PianoBeautyDbContext _context;

    public WarehouseRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<Warehouse?> GetByIdAsync(long id)
    {
        return await _context.Warehouses.FindAsync(id);
    }

    public async Task<Warehouse?> GetByCodeAsync(string code)
    {
        return await _context.Warehouses
            .FirstOrDefaultAsync(w => w.WarehouseCode == code);
    }

    public async Task<IReadOnlyList<Warehouse>> GetAllAsync()
    {
        return await _context.Warehouses
            .OrderBy(w => w.WarehouseName)
            .ToListAsync();
    }

    public async Task<IReadOnlyList<Warehouse>> GetByStatusAsync(string status)
    {
        return await _context.Warehouses
            .Where(w => w.Status == status)
            .OrderBy(w => w.WarehouseName)
            .ToListAsync();
    }

    public async Task<Warehouse> AddAsync(Warehouse warehouse)
    {
        warehouse.CreatedAt = DateTime.UtcNow;
        warehouse.UpdatedAt = DateTime.UtcNow;
        _context.Warehouses.Add(warehouse);
        await _context.SaveChangesAsync();
        return warehouse;
    }

    public async Task UpdateAsync(Warehouse warehouse)
    {
        warehouse.UpdatedAt = DateTime.UtcNow;
        _context.Warehouses.Update(warehouse);
        await _context.SaveChangesAsync();
    }

    public async Task<bool> ExistsAsync(long id)
    {
        return await _context.Warehouses.AnyAsync(w => w.WarehouseId == id);
    }

    public async Task<bool> ExistsByCodeAsync(string code, long? excludeId = null)
    {
        var query = _context.Warehouses.Where(w => w.WarehouseCode == code);
        if (excludeId.HasValue)
        {
            query = query.Where(w => w.WarehouseId != excludeId.Value);
        }
        return await query.AnyAsync();
    }

    public async Task<bool> ExistsByNameAsync(string name, long? excludeId = null)
    {
        var query = _context.Warehouses.Where(w => w.WarehouseName == name);
        if (excludeId.HasValue)
        {
            query = query.Where(w => w.WarehouseId != excludeId.Value);
        }
        return await query.AnyAsync();
    }

    public async Task<int> CountAsync()
    {
        return await _context.Warehouses.CountAsync();
    }
}
