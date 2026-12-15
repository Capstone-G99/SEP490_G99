using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class ReceivingQuantityEntryRepository : IReceivingQuantityEntryRepository
{
    private readonly PianoBeautyDbContext _context;

    public ReceivingQuantityEntryRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<ReceivingQuantityEntry?> GetByIdAsync(
        long entryId,
        CancellationToken cancellationToken = default)
    {
        return await _context.ReceivingQuantityEntries
            .FirstOrDefaultAsync(e => e.ReceivingQuantityEntryId == entryId, cancellationToken);
    }

    public async Task<ReceivingQuantityEntry> AddAsync(
        ReceivingQuantityEntry entry,
        CancellationToken cancellationToken = default)
    {
        entry.CreatedAt = DateTime.UtcNow;
        _context.ReceivingQuantityEntries.Add(entry);
        await _context.SaveChangesAsync(cancellationToken);
        return entry;
    }

    public async Task UpdateAsync(
        ReceivingQuantityEntry entry,
        CancellationToken cancellationToken = default)
    {
        var tracked = _context.ChangeTracker.Entries<ReceivingQuantityEntry>()
            .FirstOrDefault(e => e.Entity.ReceivingQuantityEntryId == entry.ReceivingQuantityEntryId);
        if (tracked != null)
        {
            if (!ReferenceEquals(tracked.Entity, entry))
            {
                _context.Entry(tracked.Entity).CurrentValues.SetValues(entry);
            }
        }
        else
        {
            _context.ReceivingQuantityEntries.Update(entry);
        }
        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task RemoveAsync(
        ReceivingQuantityEntry entry,
        CancellationToken cancellationToken = default)
    {
        _context.ReceivingQuantityEntries.Remove(entry);
        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task RemoveRangeAsync(
        IEnumerable<ReceivingQuantityEntry> entries,
        CancellationToken cancellationToken = default)
    {
        _context.ReceivingQuantityEntries.RemoveRange(entries);
        await _context.SaveChangesAsync(cancellationToken);
    }
}
