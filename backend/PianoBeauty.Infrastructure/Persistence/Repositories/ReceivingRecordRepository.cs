using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class ReceivingRecordRepository : IReceivingRecordRepository
{
    private readonly PianoBeautyDbContext _context;

    public ReceivingRecordRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<IReadOnlyList<ReceivingRecord>> GetAllAsync(
        long? supplierId = null,
        long? warehouseId = null,
        string? status = null,
        string? search = null,
        int page = 1,
        int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var query = ApplyFilters(
            _context.ReceivingRecords.AsNoTracking().AsQueryable(),
            supplierId,
                warehouseId,
                status,
                search);

        return await query
            .OrderByDescending(r => r.ReceivedDate)
            .ThenByDescending(r => r.ReceivingRecordId)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);
    }

    public async Task<int> CountAsync(
        long? supplierId = null,
        long? warehouseId = null,
        string? status = null,
        string? search = null,
        CancellationToken cancellationToken = default)
    {
        var query = ApplyFilters(
            _context.ReceivingRecords.AsNoTracking().AsQueryable(),
            supplierId,
                warehouseId,
                status,
                search);

        return await query.CountAsync(cancellationToken);
    }

    private static IQueryable<ReceivingRecord> ApplyFilters(
        IQueryable<ReceivingRecord> query,
        long? supplierId,
        long? warehouseId,
        string? status,
        string? search)
    {
        if (supplierId.HasValue)
        {
            query = query.Where(r => r.SupplierId == supplierId.Value);
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            query = query.Where(r => r.Status == status);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            // MySQL default collation is case-insensitive, so Contains covers
            // both the receiving code and the supplier name.
            query = query.Where(r => r.ReceivingCode.Contains(search)
                                 || (r.Supplier != null && r.Supplier.SupplierName.Contains(search)));
        }

        return query;
    }

    public async Task<ReceivingRecord?> GetByIdWithDetailsAsync(
        long receivingRecordId,
        CancellationToken cancellationToken = default)
    {
        return await _context.ReceivingRecords
            .Include(r => r.Supplier)
            .Include(r => r.CreatedByUser)
            .Include(r => r.AssignedTechnician)
            .Include(r => r.Instruments)
                .ThenInclude(i => i.InstrumentType)
            .Include(r => r.Instruments)
                .ThenInclude(i => i.Model)
            .Include(r => r.Instruments)
                .ThenInclude(i => i.Model)
                    .ThenInclude(m => m!.Brand)
            .Include(r => r.Instruments)
                .ThenInclude(i => i.MaterialisedInstrument)
            .Include(r => r.Instruments)
                .ThenInclude(i => i.Location)
            .Include(r => r.QuantityEntries)
                .ThenInclude(e => e.InstrumentType)
            .Include(r => r.QuantityEntries)
                .ThenInclude(e => e.Model)
            .Include(r => r.QuantityEntries)
                .ThenInclude(e => e.CreatedByUser)
            .Include(r => r.QuantityEntries)
                .ThenInclude(e => e.Location)
            .SingleOrDefaultAsync(r => r.ReceivingRecordId == receivingRecordId, cancellationToken);
    }

    public async Task<IReadOnlyList<ReceivingRecord>> GetByIdsWithDetailsAsync(
        IReadOnlyCollection<long> receivingRecordIds,
        CancellationToken cancellationToken = default)
    {
        if (receivingRecordIds.Count == 0)
        {
            return [];
        }

        return await _context.ReceivingRecords
                    .AsNoTracking()
                    .AsSplitQuery()
                    .Include(r => r.Supplier)
                    .Include(r => r.CreatedByUser)
                    .Include(r => r.AssignedTechnician)
                    .Include(r => r.Inspections)
                    .Include(r => r.Instruments)
                        .ThenInclude(i => i.InstrumentType)
                    .Include(r => r.Instruments)
                        .ThenInclude(i => i.Model)
                        .ThenInclude(m => m!.Brand)
                    .Include(r => r.Instruments)
                        .ThenInclude(i => i.MaterialisedInstrument)
                    .Include(r => r.Instruments)
                        .ThenInclude(i => i.Location)
                    .Include(r => r.QuantityEntries)
                        .ThenInclude(e => e.InstrumentType)
                    .Include(r => r.QuantityEntries)
                        .ThenInclude(e => e.Model)
                    .Include(r => r.QuantityEntries)
                        .ThenInclude(e => e.CreatedByUser)
                    .Include(r => r.QuantityEntries)
                        .ThenInclude(e => e.Location)
                    .Where(record => receivingRecordIds.Contains(record.ReceivingRecordId))
                    .ToListAsync(cancellationToken);
    }

    public async Task<int> CountForDateAsync(
        DateOnly utcDate,
        CancellationToken cancellationToken = default)
    {
        var start = utcDate.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        var end = start.AddDays(1);
        return await _context.ReceivingRecords
            .CountAsync(r => r.ReceivedDate >= start && r.ReceivedDate < end, cancellationToken);
    }

    public async Task<ReceivingRecord> AddAsync(
        ReceivingRecord record,
        CancellationToken cancellationToken = default)
    {
        async Task SaveAsync()
        {
            record.CreatedAt = DateTime.UtcNow;
            record.UpdatedAt = DateTime.UtcNow;
            _context.ReceivingRecords.Add(record);
            await _context.SaveChangesAsync(cancellationToken);
            var sequence = record.ReceivingRecordId;
            var code = $"RCV-{sequence:D4}";
            while (await _context.ReceivingRecords.AnyAsync(existing => existing.ReceivingRecordId != record.ReceivingRecordId
                && existing.ReceivingCode == code, cancellationToken))
            {
                code = $"RCV-{++sequence:D4}";
            }

            record.ReceivingCode = code;
            await _context.SaveChangesAsync(cancellationToken);
        }

        if (!_context.Database.IsRelational() || _context.Database.CurrentTransaction != null)
        {
            await SaveAsync();
        }
        else
        {
            await _context.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
                    {
                        await using var transaction = await _context.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable, cancellationToken);
                        await SaveAsync();
                        await transaction.CommitAsync(cancellationToken);
                    });
        }

        return record;
    }

    public async Task UpdateAsync(
        ReceivingRecord record,
        CancellationToken cancellationToken = default)
    {
        record.UpdatedAt = DateTime.UtcNow;
        _context.ReceivingRecords.Update(record);
        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task RemoveAsync(
        ReceivingRecord record,
        CancellationToken cancellationToken = default)
    {
        _context.ReceivingRecords.Remove(record);
        await _context.SaveChangesAsync(cancellationToken);
    }

    public Task<bool> ExistsAsync(
        long receivingRecordId,
        CancellationToken cancellationToken = default)
    {
        return _context.ReceivingRecords
            .AnyAsync(r => r.ReceivingRecordId == receivingRecordId, cancellationToken);
    }

    public Task<bool> SupplierExistsAsync(
        long supplierId,
        CancellationToken cancellationToken = default)
    {
        return _context.Suppliers
            .AnyAsync(s => s.SupplierId == supplierId, cancellationToken);
    }

    public Task<bool> BatchExistsAsync(
        long batchId,
        CancellationToken cancellationToken = default)
    {
        // Purchase-order tables were intentionally removed from the physical
        // database. New receiving records are invoice/direct receipts only.
        return Task.FromResult(false);
    }

    public Task<IReadOnlyList<ReceivingRecord>> GetByBatchIdAsync(
        long batchId,
        CancellationToken cancellationToken = default)
    {
        // Purchase-order batches no longer exist in the physical schema.
        return Task.FromResult<IReadOnlyList<ReceivingRecord>>(Array.Empty<ReceivingRecord>());
    }
}
