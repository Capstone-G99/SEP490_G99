using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class ReceivingInstrumentRepository : IReceivingInstrumentRepository
{
    private readonly PianoBeautyDbContext _context;

    public ReceivingInstrumentRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<ReceivingInstrument?> GetByIdAsync(
        long receivingInstrumentId,
        CancellationToken cancellationToken = default)
    {
        return await _context.ReceivingInstruments
            .SingleOrDefaultAsync(i => i.ReceivingInstrumentId == receivingInstrumentId, cancellationToken);
    }

    public async Task<IReadOnlyList<ReceivingInstrument>> GetByRecordIdAsync(
        long receivingRecordId,
        CancellationToken cancellationToken = default)
    {
        return await _context.ReceivingInstruments
            .Where(i => i.ReceivingRecordId == receivingRecordId)
            .OrderBy(i => i.ReceivingInstrumentId)
            .ToListAsync(cancellationToken);
    }

    public async Task<ReceivingInstrument> AddAsync(
        ReceivingInstrument line,
        CancellationToken cancellationToken = default)
    {
        line.CreatedAt = DateTime.UtcNow;
        line.UpdatedAt = DateTime.UtcNow;
        _context.ReceivingInstruments.Add(line);
        await _context.SaveChangesAsync(cancellationToken);
        return line;
    }

    public async Task UpdateAsync(
        ReceivingInstrument line,
        CancellationToken cancellationToken = default)
    {
        line.UpdatedAt = DateTime.UtcNow;
        _context.ReceivingInstruments.Update(line);
        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task<bool> ExistsSerialInRecordAsync(
        long receivingRecordId,
        string serialNumber,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(serialNumber))
        {
            return false;
        }

        return await _context.ReceivingInstruments
            .AnyAsync(i => i.ReceivingRecordId == receivingRecordId
                        && i.SerialNumber == serialNumber, cancellationToken);
    }

    public async Task<bool> ExistsSerialAsync(
        string serialNumber,
        IEnumerable<long>? excludeInstrumentIds = null,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(serialNumber))
        {
            return false;
        }

        var trimmed = serialNumber.Trim();
        var query = _context.ReceivingInstruments
            .Where(i => i.SerialNumber == trimmed
                     && i.ReceivingRecord != null
                     && i.ReceivingRecord.Status != "Cancelled");

        if (excludeInstrumentIds != null)
        {
            var excludeList = excludeInstrumentIds.ToList();
            if (excludeList.Count > 0)
            {
                query = query.Where(i => !excludeList.Contains(i.ReceivingInstrumentId));
            }
        }

        return await query.AnyAsync(cancellationToken);
    }

    public async Task<IReadOnlySet<string>> FindExistingSerialNumbersAsync(
        IEnumerable<string> serialNumbers,
        IEnumerable<long>? excludeInstrumentIds = null,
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

        var query = _context.ReceivingInstruments
            .AsNoTracking()
            .Where(instrument => instrument.SerialNumber != null
                && normalized.Contains(instrument.SerialNumber.Trim().ToUpper())
                && instrument.ReceivingRecord != null
                && instrument.ReceivingRecord.Status != "Cancelled");
        var excludeList = excludeInstrumentIds?.ToList();
        if (excludeList?.Count > 0)
        {
            query = query.Where(instrument => !excludeList.Contains(instrument.ReceivingInstrumentId));
        }

        var existing = await query
            .Select(instrument => instrument.SerialNumber!)
            .ToListAsync(cancellationToken);
        return existing.ToHashSet(StringComparer.OrdinalIgnoreCase);
    }

    public Task<bool> ModelExistsAsync(
        long modelId,
        CancellationToken cancellationToken = default)
    {
        return _context.InstrumentModels
            .AnyAsync(m => m.ModelId == modelId, cancellationToken);
    }

    public Task<bool> InstrumentTypeExistsAsync(
        long instrumentTypeId,
        CancellationToken cancellationToken = default)
    {
        return _context.InstrumentTypes
            .AnyAsync(t => t.InstrumentTypeId == instrumentTypeId, cancellationToken);
    }

    public async Task RemoveRangeAsync(
        IEnumerable<ReceivingInstrument> instruments,
        CancellationToken cancellationToken = default)
    {
        _context.ReceivingInstruments.RemoveRange(instruments);
        await _context.SaveChangesAsync(cancellationToken);
    }
}
