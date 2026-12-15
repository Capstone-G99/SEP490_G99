using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public class SupplierRepository : ISupplierRepository
{
    private readonly PianoBeautyDbContext _context;

    public SupplierRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<Supplier?> GetByIdAsync(long id)
    {
        return await _context.Suppliers.FindAsync(id);
    }

    public async Task<Supplier?> GetByCodeAsync(string code)
    {
        return await _context.Suppliers
            .FirstOrDefaultAsync(s => s.SupplierCode == code);
    }

    public async Task<IReadOnlyList<Supplier>> GetAllAsync()
    {
        return await _context.Suppliers
            .OrderBy(s => s.SupplierName)
            .ToListAsync();
    }

    public async Task<IReadOnlyList<Supplier>> GetByStatusAsync(string status)
    {
        return await _context.Suppliers
            .Where(s => s.Status == status)
            .OrderBy(s => s.SupplierName)
            .ToListAsync();
    }

    public async Task<Supplier> AddAsync(Supplier supplier)
    {
        supplier.CreatedAt = DateTime.UtcNow;
        supplier.UpdatedAt = DateTime.UtcNow;
        _context.Suppliers.Add(supplier);
        await _context.SaveChangesAsync();
        return supplier;
    }

    public async Task UpdateAsync(Supplier supplier)
    {
        supplier.UpdatedAt = DateTime.UtcNow;
        _context.Suppliers.Update(supplier);
        await _context.SaveChangesAsync();
    }

    public async Task<bool> ExistsAsync(long id)
    {
        return await _context.Suppliers.AnyAsync(s => s.SupplierId == id);
    }

    public async Task<bool> ExistsByCodeAsync(string code, long? excludeId = null)
    {
        var query = _context.Suppliers.Where(s => s.SupplierCode == code);
        if (excludeId.HasValue)
        {
            query = query.Where(s => s.SupplierId != excludeId.Value);
        }
        return await query.AnyAsync();
    }

    public async Task<bool> ExistsByNameAsync(string name, long? excludeId = null)
    {
        var query = _context.Suppliers.Where(s => s.SupplierName == name);
        if (excludeId.HasValue)
        {
            query = query.Where(s => s.SupplierId != excludeId.Value);
        }
        return await query.AnyAsync();
    }

    public async Task<int> CountAsync()
    {
        return await _context.Suppliers.CountAsync();
    }
}
