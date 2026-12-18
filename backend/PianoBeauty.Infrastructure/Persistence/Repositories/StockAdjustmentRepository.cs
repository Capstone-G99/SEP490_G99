using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class StockAdjustmentRepository : IStockAdjustmentRepository
{
    private readonly PianoBeautyDbContext _context;

    public StockAdjustmentRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<IReadOnlyList<StockAdjustment>> GetAllAsync(
        long? instrumentId = null,
        string? adjustmentType = null,
        string? status = null,
        DateTime? from = null,
        DateTime? to = null,
        int page = 1,
        int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var query = ApplyFilters(
            _context.StockAdjustments.AsNoTracking().AsQueryable(),
            instrumentId,
                adjustmentType,
                status,
                from,
                to);

        return await query
            .OrderByDescending(a => a.CreatedAt)
            .ThenByDescending(a => a.StockAdjustmentId)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);
    }

    public async Task<int> CountAsync(
        long? instrumentId = null,
        string? adjustmentType = null,
        string? status = null,
        DateTime? from = null,
        DateTime? to = null,
        CancellationToken cancellationToken = default)
    {
        var query = ApplyFilters(
            _context.StockAdjustments.AsNoTracking().AsQueryable(),
            instrumentId,
                adjustmentType,
                status,
                from,
                to);

        return await query.CountAsync(cancellationToken);
    }

    private static IQueryable<StockAdjustment> ApplyFilters(
        IQueryable<StockAdjustment> query,
        long? instrumentId,
        string? adjustmentType,
        string? status,
        DateTime? from,
        DateTime? to)
    {
        if (instrumentId.HasValue)
        {
            query = query.Where(a => a.InstrumentId == instrumentId.Value);
        }

        if (!string.IsNullOrWhiteSpace(adjustmentType))
        {
            query = query.Where(a => a.AdjustmentType == adjustmentType);
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            query = query.Where(a => a.Status == status);
        }

        if (from.HasValue)
        {
            query = query.Where(a => a.CreatedAt >= from.Value);
        }

        if (to.HasValue)
        {
            query = query.Where(a => a.CreatedAt <= to.Value);
        }

        return query;
    }

    public async Task<StockAdjustment?> GetByIdWithDetailsAsync(
        long stockAdjustmentId,
        CancellationToken cancellationToken = default)
    {
        return await _context.StockAdjustments
            .Include(a => a.Instrument)
            .Include(a => a.CreatedByUser)
            .Include(a => a.ReviewedByUser)
            .Include(a => a.ReferenceTransaction)
            .SingleOrDefaultAsync(a => a.StockAdjustmentId == stockAdjustmentId, cancellationToken);
    }

    public async Task<int> CountForDateAsync(
        DateOnly utcDate,
        CancellationToken cancellationToken = default)
    {
        var start = utcDate.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        var end = start.AddDays(1);
        return await _context.StockAdjustments
            .CountAsync(a => a.CreatedAt >= start && a.CreatedAt < end, cancellationToken);
    }

    public async Task<StockAdjustment> AddAsync(
        StockAdjustment adjustment,
        CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;
        adjustment.CreatedAt = now;
        adjustment.UpdatedAt = now;
        await SequentialDocumentCode.SaveAsync(_context, () =>
        {
            _context.StockAdjustments.Add(adjustment);
            return Task.CompletedTask;
        }, async () =>
        {
            var sequence = adjustment.StockAdjustmentId;
            var code = $"ADJ-{sequence:D4}";
            while (await _context.StockAdjustments.AnyAsync(existing => existing.StockAdjustmentId != adjustment.StockAdjustmentId
                && existing.AdjustmentCode == code, cancellationToken))
            {
                code = $"ADJ-{++sequence:D4}";
            }

            adjustment.AdjustmentCode = code;
        }, cancellationToken);
        return adjustment;
    }

    public async Task<bool> HasPendingAsync(
        long instrumentId,
        CancellationToken cancellationToken = default)
    {
        return await _context.StockAdjustments
            .AnyAsync(a => a.InstrumentId == instrumentId && a.Status == "Pending", cancellationToken);
    }

    public async Task UpdateAsync(
        StockAdjustment adjustment,
        CancellationToken cancellationToken = default)
    {
        adjustment.UpdatedAt = DateTime.UtcNow;
        _context.StockAdjustments.Update(adjustment);
        await _context.SaveChangesAsync(cancellationToken);
    }
}
