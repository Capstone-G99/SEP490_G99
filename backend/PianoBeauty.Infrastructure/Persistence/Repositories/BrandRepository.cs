using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public class BrandRepository : IBrandRepository
{
    private readonly PianoBeautyDbContext _context;

    public BrandRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<Brand?> GetByIdAsync(long id)
    {
        return await _context.Brands.FindAsync(id);
    }

    public async Task<Brand?> GetByNameAsync(string name)
    {
        return await _context.Brands
            .FirstOrDefaultAsync(b => b.BrandName == name);
    }

    public async Task<IReadOnlyList<Brand>> GetAllAsync()
    {
        return await _context.Brands
            .OrderBy(b => b.BrandName)
            .ToListAsync();
    }

    public async Task<Brand> AddAsync(Brand brand)
    {
        brand.CreatedAt = DateTime.UtcNow;
        brand.UpdatedAt = DateTime.UtcNow;
        _context.Brands.Add(brand);
        await _context.SaveChangesAsync();
        return brand;
    }

    public async Task UpdateAsync(Brand brand)
    {
        brand.UpdatedAt = DateTime.UtcNow;
        _context.Brands.Update(brand);
        await _context.SaveChangesAsync();
    }

    public async Task<bool> ExistsAsync(long id)
    {
        return await _context.Brands.AnyAsync(b => b.BrandId == id);
    }

    public async Task<bool> ExistsByNameAsync(string name, long? excludeId = null)
    {
        var query = _context.Brands.Where(b => b.BrandName == name);
        if (excludeId.HasValue)
        {
            query = query.Where(b => b.BrandId != excludeId.Value);
        }
        return await query.AnyAsync();
    }

    public async Task<int> CountAsync()
    {
        return await _context.Brands.CountAsync();
    }
}
