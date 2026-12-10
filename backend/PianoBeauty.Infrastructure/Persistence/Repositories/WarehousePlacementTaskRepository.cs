using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

/// <summary>
/// EF-backed persistence for the UC-58A warehouse-placement work orders.
/// </summary>
public sealed class WarehousePlacementTaskRepository : IWarehousePlacementTaskRepository
{
    private readonly PianoBeautyDbContext _context;

    public WarehousePlacementTaskRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<IReadOnlyList<WarehousePlacementTask>> GetAllAsync(
        long? receivingRecordId = null,
        long? assignedToUserId = null,
        string? status = null,
        string? search = null,
        int page = 1,
        int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var query = ApplyFilters(
            _context.WarehousePlacementTasks.AsNoTracking(),
            receivingRecordId,
            assignedToUserId,
            status,
            search);

        return await query
            .Include(t => t.ReceivingRecord)
            .Include(t => t.AssignedToUser)
            .Include(t => t.CreatedBy)
            .Include(t => t.Items)
            .OrderByDescending(t => t.WarehousePlacementTaskId)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);
    }

    public async Task<int> CountAsync(
        long? receivingRecordId = null,
        long? assignedToUserId = null,
        string? status = null,
        string? search = null,
        CancellationToken cancellationToken = default)
    {
        var query = ApplyFilters(
            _context.WarehousePlacementTasks.AsNoTracking(),
            receivingRecordId,
            assignedToUserId,
            status,
            search);

        return await query.CountAsync(cancellationToken);
    }

    public async Task<WarehousePlacementTask?> GetByIdAsync(
        long warehousePlacementTaskId,
        CancellationToken cancellationToken = default)
    {
        return await _context.WarehousePlacementTasks
            .AsNoTracking()
            .Include(t => t.ReceivingRecord)
            .Include(t => t.AssignedToUser)
            .Include(t => t.CreatedBy)
            .Include(t => t.Items)
                .ThenInclude(i => i.ReceivingInstrument)
                    .ThenInclude(r => r.Model)
                        .ThenInclude(m => m!.Brand)
            .Include(t => t.Items)
                .ThenInclude(i => i.ReceivingInstrument)
                    .ThenInclude(r => r.InstrumentType)
            .Include(t => t.Items)
                .ThenInclude(i => i.TargetLocation)
            .Include(t => t.Items)
                .ThenInclude(i => i.CompletedByUser)
            .SingleOrDefaultAsync(t => t.WarehousePlacementTaskId == warehousePlacementTaskId, cancellationToken);
    }

    public async Task<WarehousePlacementTask?> GetByIdForUpdateAsync(
        long warehousePlacementTaskId,
        CancellationToken cancellationToken = default)
    {
        // The tracked entity combined with the Status concurrency token guarantees
        // that two concurrent staff sessions cannot interleave a double start /
        // double completion: EF issues the UPDATE with the original status in the
        // WHERE clause, so the loser of the race gets a DbUpdateConcurrencyException.
        return await _context.WarehousePlacementTasks
            .Include(t => t.Items)
                .ThenInclude(i => i.ReceivingInstrument)
                    .ThenInclude(r => r.Model)
                        .ThenInclude(m => m!.Brand)
            .Include(t => t.Items)
                .ThenInclude(i => i.ReceivingInstrument)
                    .ThenInclude(r => r.InstrumentType)
            .Include(t => t.Items)
                .ThenInclude(i => i.TargetLocation)
            .SingleOrDefaultAsync(t => t.WarehousePlacementTaskId == warehousePlacementTaskId, cancellationToken);
    }

    public async Task<WarehousePlacementTask?> GetActiveByReceivingRecordIdAsync(
        long receivingRecordId,
        CancellationToken cancellationToken = default)
    {
        return await _context.WarehousePlacementTasks
            .AsNoTracking()
            .Include(t => t.Items)
            .Where(t => t.ReceivingRecordId == receivingRecordId && t.Status != "Completed")
            .OrderByDescending(t => t.WarehousePlacementTaskId)
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<int> CountForDateAsync(DateOnly utcDate, CancellationToken cancellationToken = default)
    {
        var start = utcDate.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        var end = start.AddDays(1);
        return await _context.WarehousePlacementTasks
            .CountAsync(t => t.CreatedAt >= start && t.CreatedAt < end, cancellationToken);
    }

    public async Task<WarehousePlacementTask> AddAsync(
        WarehousePlacementTask task,
        CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;
        task.CreatedAt = now;
        task.UpdatedAt = now;
        await SequentialDocumentCode.SaveAsync(_context, () =>
        {
            _context.WarehousePlacementTasks.Add(task);
            return Task.CompletedTask;
        }, async () =>
        {
            var sequence = task.WarehousePlacementTaskId;
            var code = $"WPT-{sequence:D4}";
            while (await _context.WarehousePlacementTasks.AnyAsync(existing => existing.WarehousePlacementTaskId != task.WarehousePlacementTaskId
                && existing.TaskCode == code, cancellationToken))
                code = $"WPT-{++sequence:D4}";
            task.TaskCode = code;
        }, cancellationToken);
        return task;
    }

    public async Task UpdateAsync(
        WarehousePlacementTask task,
        CancellationToken cancellationToken = default)
    {
        task.UpdatedAt = DateTime.UtcNow;

        // Only the header row is written. DbContext.Update() would mark every
        // reachable entity (items, receiving instruments, warehouse locations) as
        // modified and rewrite their columns too, which is both wasteful and
        // risky — the instrument rows belong to the receiving aggregate and the
        // location rows to the master data.
        var tracked = await _context.WarehousePlacementTasks
            .SingleAsync(t => t.WarehousePlacementTaskId == task.WarehousePlacementTaskId, cancellationToken);

        tracked.Status = task.Status;
        tracked.Notes = task.Notes;
        tracked.StartedAt = task.StartedAt;
        tracked.CompletedAt = task.CompletedAt;
        tracked.UpdatedAt = task.UpdatedAt;

        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task UpdateItemAsync(
        WarehousePlacementTaskItem item,
        CancellationToken cancellationToken = default)
    {
        item.UpdatedAt = DateTime.UtcNow;

        // Same reasoning as UpdateAsync: write the item columns only.
        var tracked = await _context.WarehousePlacementTaskItems
            .SingleAsync(i => i.WarehousePlacementTaskItemId == item.WarehousePlacementTaskItemId, cancellationToken);

        tracked.Status = item.Status;
        tracked.CompletedByUserId = item.CompletedByUserId;
        tracked.CompletedAt = item.CompletedAt;
        tracked.Note = item.Note;
        tracked.UpdatedAt = item.UpdatedAt;

        await _context.SaveChangesAsync(cancellationToken);
    }

    private static IQueryable<WarehousePlacementTask> ApplyFilters(
        IQueryable<WarehousePlacementTask> query,
        long? receivingRecordId,
        long? assignedToUserId,
        string? status,
        string? search)
    {
        if (receivingRecordId.HasValue)
        {
            query = query.Where(t => t.ReceivingRecordId == receivingRecordId.Value);
        }

        if (assignedToUserId.HasValue)
        {
            query = query.Where(t => t.AssignedToUserId == assignedToUserId.Value);
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            var normalized = status.Trim();
            query = query.Where(t => t.Status == normalized);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            // MySQL default collation is case-insensitive, so Contains covers
            // the task code, the receiving code and the assigned staff name.
            var term = search.Trim();
            query = query.Where(t => t.TaskCode.Contains(term)
                                 || (t.ReceivingRecord != null && t.ReceivingRecord.ReceivingCode.Contains(term))
                                 || (t.AssignedToUser != null && t.AssignedToUser.FullName.Contains(term)));
        }

        return query;
    }
}
