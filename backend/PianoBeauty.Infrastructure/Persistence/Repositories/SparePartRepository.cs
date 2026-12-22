using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.SpareParts.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class SparePartRepository : ISparePartRepository
{
    private readonly PianoBeautyDbContext _context;

    public Task<Dictionary<long, decimal>> GetPendingWorkshopQuantitiesAsync(List<long> ids, CancellationToken ct)
        => WorkshopSparePartIssues.PendingQuantitiesAsync(_context, ids, ct);

    public SparePartRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    /// <summary>
    /// Truy vấn danh sách linh kiện có áp dụng các bộ lọc tùy chọn.
    /// </summary>
    /// <param name="search">Từ khóa tìm kiếm (PartName / PartCode / Description, không phân biệt hoa thường).</param>
    /// <param name="category">Lọc theo Category chính xác; null/empty = bỏ qua.</param>
    /// <param name="belowThreshold">true = chỉ trả Items StockQuantity &lt; MinStockThreshold; null = bỏ qua.</param>
    /// <param name="cancellationToken">Token hủy.</param>
    /// <returns>Danh sách Item sắp xếp theo Category rồi PartName.</returns>
    public async Task<IReadOnlyList<SparePart>> GetAllAsync(
        string? search = null,
        string? category = null,
        bool? belowThreshold = null,
        CancellationToken cancellationToken = default)
    {
        var query = _context.SpareParts.Include(sp => sp.Location).AsNoTracking();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLowerInvariant();
            query = query.Where(sp =>
                sp.PartName.ToLower().Contains(s) ||
                (sp.PartCode != null && sp.PartCode.ToLower().Contains(s)) ||
                (sp.Description != null && sp.Description.ToLower().Contains(s)));
        }

        if (!string.IsNullOrWhiteSpace(category))
        {
            query = query.Where(sp => sp.Category == category);
        }

        if (belowThreshold == true)
        {
            query = query.Where(sp => sp.StockQuantity < sp.MinStockThreshold);
        }

        return await query
            .OrderBy(sp => sp.Category)
            .ThenBy(sp => sp.PartName)
            .ToListAsync(cancellationToken);
    }

    public Task<SparePart?> GetByIdAsync(long id, CancellationToken cancellationToken = default)
    {
        return _context.SpareParts
            .Include(sp => sp.Location)
            .FirstOrDefaultAsync(sp => sp.SparePartId == id, cancellationToken);
    }

    public Task<SparePart?> GetByCodeAsync(string partCode, CancellationToken cancellationToken = default)
    {
        return _context.SpareParts.FirstOrDefaultAsync(sp => sp.PartCode == partCode, cancellationToken);
    }

    public Task<bool> ExistsByCodeAsync(
        string partCode,
        long? excludeId = null,
        CancellationToken cancellationToken = default)
    {
        var query = _context.SpareParts.Where(sp => sp.PartCode == partCode);
        if (excludeId.HasValue)
        {
            query = query.Where(sp => sp.SparePartId != excludeId.Value);
        }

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
        var tracked = _context.ChangeTracker.Entries<SparePart>()
            .FirstOrDefault(e => e.Entity.SparePartId == entity.SparePartId);

        if (tracked != null)
        {
            if (!ReferenceEquals(tracked.Entity, entity))
            {
                _context.Entry(tracked.Entity).CurrentValues.SetValues(entity);
            }
        }
        else
        {
            _context.SpareParts.Update(entity);
        }

        await _context.SaveChangesAsync(cancellationToken);
        return entity;
    }

    public async Task<bool> DeleteAsync(long id, CancellationToken cancellationToken = default)
    {
        var entity = await _context.SpareParts.FindAsync(new object[] { id }, cancellationToken);
        if (entity == null)
        {
            return false;
        }

        _context.SpareParts.Remove(entity);
        await _context.SaveChangesAsync(cancellationToken);
        return true;
    }

    public Task<bool> ExistsAsync(long id, CancellationToken cancellationToken = default)
    {
        return _context.SpareParts.AnyAsync(sp => sp.SparePartId == id, cancellationToken);
    }

    public async Task<bool> AdjustStockAsync(long id, int delta, CancellationToken cancellationToken = default)
    {
        var sp = await _context.SpareParts.FindAsync(new object[] { id }, cancellationToken);
        if (sp == null)
        {
            return false;
        }

        if (delta < 0 && sp.StockQuantity + delta < 0)
        {
            return false;
        }

        sp.StockQuantity += delta;
        sp.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(cancellationToken);
        return true;
    }

    public async Task<Dictionary<long, int>> GetBoxCountsAsync(
        IEnumerable<long> sparePartIds,
            CancellationToken cancellationToken = default)
    {
        var branches = await GetPriceBranchesAsync(sparePartIds, cancellationToken);
        return branches.ToDictionary(p => p.Key, p => p.Value.Sum(b => b.TotalBoxes));
    }

    public async Task<Dictionary<long, List<SparePartPriceBranchDto>>> GetPriceBranchesAsync(
        IEnumerable<long> sparePartIds,
            CancellationToken cancellationToken = default)
    {
        var ids = sparePartIds.Distinct().ToList();
        var lots = await _context.SparePartLots
            .AsNoTracking()
            .Where(l => ids.Contains(l.SparePartId))
                .ToListAsync(cancellationToken);
        var parts = await _context.SpareParts
            .AsNoTracking()
            .Where(p => ids.Contains(p.SparePartId))
                .ToListAsync(cancellationToken);
        var result = ids.ToDictionary(id => id, _ => new List<SparePartPriceBranchDto>());
        foreach (var part in parts)
        {
            var partLots = lots.Where(l => l.SparePartId == part.SparePartId).ToList();
            var branches = partLots
                .Where(l => l.RemainingQuantity > 0)
                .GroupBy(l => l.UnitCost)
                .Select(g => new SparePartPriceBranchDto
                {
                    UnitCost = g.Key,
                    TotalBoxes = g.Count(),
                    TotalQuantity = g.Sum(l => l.RemainingQuantity)
                })
                    .ToList();
            // Only genuine legacy stock can supplement the lot ledger. A depleted lot's
            // original receiving quantity must never be counted as available stock again.
            var legacyQuantity = part.StockQuantity - partLots.Sum(l => l.RemainingQuantity);
            if (legacyQuantity > 0)
            {
                var branch = branches.FirstOrDefault(b => b.UnitCost == part.UnitPrice);
                if (branch is null)
                {
                    branch = new SparePartPriceBranchDto { UnitCost = part.UnitPrice };
                    branches.Add(branch);
                }
                branch.TotalQuantity += legacyQuantity;
                branch.TotalBoxes++;
            }
            result[part.SparePartId] = branches.OrderBy(b => b.UnitCost).ToList();
        }
        return result;
    }
    private static int ParseBoxCount(string? notes)
    {
        if (string.IsNullOrWhiteSpace(notes))
        {
            return 1;
        }

        var match = System.Text.RegularExpressions.Regex.Match(
                    notes,
                    @"(?:Quy cách:\s*)?(\d+)\s*thùng",
                    System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        if (match.Success && int.TryParse(match.Groups[1].Value, out var count) && count > 0)
        {
            return count;
        }
        return 1;
    }
}
