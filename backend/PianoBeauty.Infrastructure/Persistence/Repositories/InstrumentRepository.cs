using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public class InstrumentRepository : IInstrumentRepository
{
    private readonly PianoBeautyDbContext _context;

    public InstrumentRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<IEnumerable<long>> GetAuditUnlocatedIdsAsync(
        IReadOnlyCollection<long> ids,
        CancellationToken cancellationToken)
    {
        return await UnconfirmedLocations(_context)
            .Where(entry => ids.Contains(entry.InstrumentId))
            .Select(entry => entry.InstrumentId)
            .ToListAsync(cancellationToken);
    }

    internal static IQueryable<InventoryTransaction> UnconfirmedLocations(PianoBeautyDbContext db)
    {
        return db.InventoryTransactions
            .Where(entry => entry.Instrument.LocationId == null
                && entry.TransactionType == "AuditLocationUnconfirmed")
            .Where(entry => !db.InventoryTransactions.Any(next =>
                next.InstrumentId == entry.InstrumentId
                && (next.FromLocationId != null || next.ToLocationId != null)
                && (next.TransactionDate > entry.TransactionDate
                    || (next.TransactionDate == entry.TransactionDate
                        && next.InventoryTransactionId > entry.InventoryTransactionId))));
    }

    public async Task<Instrument?> GetByIdAsync(long id)
    {
        var instrument = await _context.Instruments.SingleOrDefaultAsync(i => i.InstrumentId == id);
        if (instrument is not null)
        {
            await InstrumentSellingPrices.ApplyAsync(_context, [instrument]);
        }

        return instrument;
    }

    public async Task<Instrument?> GetByIdWithDetailsAsync(long id)
    {
        var instrument = await _context.Instruments
            .Include(i => i.InstrumentType)
            .Include(i => i.Model)
            .ThenInclude(m => m.Brand)
            .Include(i => i.Location)
            .FirstOrDefaultAsync(i => i.InstrumentId == id);
        if (instrument is not null)
        {
            await InstrumentSellingPrices.ApplyAsync(_context, [instrument]);
        }

        return instrument;
    }

    public async Task<Instrument?> GetByInventoryNumberAsync(string inventoryNumber)
    {
        return await _context.Instruments
            .FirstOrDefaultAsync(i => i.InventoryNumber == inventoryNumber);
    }

    public async Task<Instrument?> GetBySerialNumberAsync(string serialNumber)
    {
        return await _context.Instruments
            .FirstOrDefaultAsync(i => i.SerialNumber == serialNumber);
    }

    public async Task<IReadOnlyList<Instrument>> GetByIdsAsync(
        IReadOnlyCollection<long> ids,
        CancellationToken cancellationToken = default)
    {
        if (ids.Count == 0)
        {
            return [];
        }

        var instruments = await _context.Instruments
                    .Where(instrument => ids.Contains(instrument.InstrumentId))
                    .ToListAsync(cancellationToken);
        await InstrumentSellingPrices.ApplyAsync(_context, instruments, cancellationToken);
        return instruments;
    }

    public async Task<IReadOnlyList<Instrument>> GetAllAsync()
    {
        var instruments = await _context.Instruments
            .AsNoTracking()
            .Include(i => i.InstrumentType)
            .Include(i => i.Model)
            .ThenInclude(m => m.Brand)
            .Include(i => i.Location)
            .OrderByDescending(i => i.CreatedAt)
            .ToListAsync();
        await InstrumentSellingPrices.ApplyAsync(_context, instruments);
        return instruments;
    }

    public async Task<Instrument> AddAsync(Instrument instrument, CancellationToken cancellationToken = default)
    {
        instrument.CreatedAt = DateTime.UtcNow;
        instrument.UpdatedAt = DateTime.UtcNow;
        instrument.ReceivedAt ??= instrument.CreatedAt;
        await InventoryValuation.AssignVersionAsync(_context, instrument, cancellationToken);
        _context.Instruments.Add(instrument);
        if (instrument.IsUnrepairableReported)
        {
            _context.InstrumentAssessments.Add(new InstrumentAssessment
            {
                Instrument = instrument,
                IsUnrepairable = true,
                Reason = "Kiểm định nhập kho: không thể sửa chữa",
                ReportedBy = instrument.UnrepairableReportedBy ?? 0,
                Status = instrument.Status == "PendingDisposal" ? "Approved" : "Pending",
                ReviewedBy = instrument.Status == "PendingDisposal" ? (instrument.UnrepairableReportedBy ?? 0) : null,
                ReviewedAt = instrument.Status == "PendingDisposal" ? DateTime.UtcNow : null
            });
        }

        await _context.SaveChangesAsync(cancellationToken);
        await InstrumentSellingPrices.ApplyAsync(_context, [instrument], cancellationToken);
        return instrument;
    }

    public async Task UpdateAsync(Instrument instrument, CancellationToken cancellationToken = default)
    {
        instrument.UpdatedAt = DateTime.UtcNow;
        await InventoryValuation.AssignVersionAsync(_context, instrument, cancellationToken);
        _context.Instruments.Update(instrument);
        await _context.SaveChangesAsync(cancellationToken);
        await InstrumentSellingPrices.ApplyAsync(_context, [instrument], cancellationToken);
    }

    public async Task UpdateNotesAsync(Instrument instrument, CancellationToken cancellationToken = default)
    {
        instrument.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task MarkForDisposalAsync(Instrument instrument, CancellationToken cancellationToken = default)
    {
        instrument.Condition = "Unrepairable";
        instrument.Status = "PendingDisposal";
        instrument.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(cancellationToken);
        await InstrumentSellingPrices.ApplyAsync(_context, [instrument], cancellationToken);
    }

    public async Task<bool> ExistsAsync(long id, CancellationToken cancellationToken = default)
    {
        return await _context.Instruments.AnyAsync(i => i.InstrumentId == id, cancellationToken);
    }

    public async Task<bool> ExistsByInventoryNumberAsync(
        string inventoryNumber,
        long? excludeId = null,
        CancellationToken cancellationToken = default)
    {
        var query = _context.Instruments.Where(i => i.InventoryNumber == inventoryNumber);
        if (excludeId.HasValue)
        {
            query = query.Where(i => i.InstrumentId != excludeId.Value);
        }
        return await query.AnyAsync(cancellationToken);
    }

    public async Task<bool> ExistsBySerialNumberAsync(
        string serialNumber,
        long? excludeId = null,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(serialNumber))
        {
            return false;
        }

        var query = _context.Instruments.Where(i => i.SerialNumber == serialNumber);
        if (excludeId.HasValue)
        {
            query = query.Where(i => i.InstrumentId != excludeId.Value);
        }
        return await query.AnyAsync(cancellationToken);
    }

    public async Task<IReadOnlySet<string>> FindExistingSerialNumbersAsync(
        IEnumerable<string> serialNumbers,
        IReadOnlyCollection<long>? excludeIds = null,
        CancellationToken cancellationToken = default)
    {
        var normalized = serialNumbers
            .Where(value => !string.IsNullOrWhiteSpace(value))
            .Select(value => value.Trim().ToUpper())
            .Distinct()
            .ToList();
        if (normalized.Count == 0)
        {
            return new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        }

        var query = _context.Instruments
            .AsNoTracking()
            .Where(instrument => instrument.SerialNumber != null
                && normalized.Contains(instrument.SerialNumber.Trim().ToUpper()));
        if (excludeIds?.Count > 0)
        {
            query = query.Where(instrument => !excludeIds.Contains(instrument.InstrumentId));
        }

        var existing = await query
            .Select(instrument => instrument.SerialNumber!)
            .ToListAsync(cancellationToken);
        return existing.ToHashSet(StringComparer.OrdinalIgnoreCase);
    }

    public async Task<int> CountAsync(CancellationToken cancellationToken = default)
    {
        return await _context.Instruments.CountAsync(cancellationToken);
    }

    public async Task<IReadOnlySet<long>> GetOccupiedLocationIdsAsync(
        IEnumerable<long> locationIds,
        long? excludeInstrumentId = null,
        CancellationToken cancellationToken = default)
    {
        // Keep this as List<T>. On newer .NET runtimes an array can bind to
        // MemoryExtensions.Contains(ReadOnlySpan<T>), which EF Core 8 cannot
        // evaluate while extracting query parameters.
        var ids = locationIds.Distinct().ToList();
        if (ids.Count == 0)
        {
            return new HashSet<long>();
        }

        var query = _context.Instruments
            .Where(i => i.LocationId.HasValue && ids.Contains(i.LocationId.Value));
        if (excludeInstrumentId.HasValue)
        {
            query = query.Where(i => i.InstrumentId != excludeInstrumentId.Value);
        }

        var occupiedIds = await query
            .Select(i => i.LocationId!.Value)
            .Concat(InstrumentLocationHolds
                .LocationIds(_context, excludeInstrumentId)
                .Where(id => ids.Contains(id)))
            .Distinct()
            .ToListAsync(cancellationToken);
        return occupiedIds.ToHashSet();
    }

    public async Task<int> CountForDateAsync(DateOnly utcDate, CancellationToken cancellationToken = default)
    {
        var start = utcDate.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        var end = start.AddDays(1);
        return await _context.Instruments
            .CountAsync(i => i.CreatedAt >= start && i.CreatedAt < end, cancellationToken);
    }
}
