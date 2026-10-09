using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class SparePartRepository : ISparePartRepository
{
    private readonly PianoBeautyDbContext _context;

    public SparePartRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<IReadOnlyList<SparePart>> GetAllAsync(
        string? search = null,
        string? category = null,
        CancellationToken cancellationToken = default)
    {
        var query = _context.SpareParts.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLowerInvariant();
            query = query.Where(sp =>
                sp.PartName.ToLower().Contains(s) ||
                (sp.PartCode != null && sp.PartCode.ToLower().Contains(s)) ||
                (sp.Description != null && sp.Description.ToLower().Contains(s)));
        }

        if (!string.IsNullOrWhiteSpace(category))
            query = query.Where(sp => sp.Category == category);

        return await query
            .OrderBy(sp => sp.Category)
            .ThenBy(sp => sp.PartName)
            .ToListAsync(cancellationToken);
    }

    public Task<SparePart?> GetByIdAsync(long id, CancellationToken cancellationToken = default) =>
        _context.SpareParts.FirstOrDefaultAsync(sp => sp.SparePartId == id, cancellationToken);

    public Task<SparePart?> GetByCodeAsync(string partCode, CancellationToken cancellationToken = default) =>
        _context.SpareParts.FirstOrDefaultAsync(sp => sp.PartCode == partCode, cancellationToken);

    public Task<bool> ExistsByCodeAsync(string partCode, long? excludeId = null, CancellationToken cancellationToken = default)
    {
        var query = _context.SpareParts.Where(sp => sp.PartCode == partCode);
        if (excludeId.HasValue)
            query = query.Where(sp => sp.SparePartId != excludeId.Value);
        return query.AnyAsync(cancellationToken);
    }

    public async Task<SparePart> AddAsync(SparePart entity, CancellationToken cancellationToken = default)
    {
        _context.SpareParts.Add(entity);
        await _context.SaveChangesAsync(cancellationToken);
        return entity;
    }

    public async Task<SparePart> UpdateAsync(SparePart entity, CancellationToken cancellationToken = default)
    {
        entity.UpdatedAt = DateTime.UtcNow;
        _context.SpareParts.Update(entity);
        await _context.SaveChangesAsync(cancellationToken);
        return entity;
    }

    public async Task<bool> DeleteAsync(long id, CancellationToken cancellationToken = default)
    {
        var entity = await _context.SpareParts.FindAsync(new object[] { id }, cancellationToken);
        if (entity == null) return false;
        _context.SpareParts.Remove(entity);
        await _context.SaveChangesAsync(cancellationToken);
        return true;
    }

    public Task<bool> ExistsAsync(long id, CancellationToken cancellationToken = default) =>
        _context.SpareParts.AnyAsync(sp => sp.SparePartId == id, cancellationToken);

    public async Task<bool> AdjustStockAsync(long id, int delta, CancellationToken cancellationToken = default)
    {
        var sp = await _context.SpareParts.FindAsync(new object[] { id }, cancellationToken);
        if (sp == null) return false;
        if (delta < 0 && sp.StockQuantity + delta < 0) return false;

        sp.StockQuantity += delta;
        sp.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(cancellationToken);
        return true;
    }
}
