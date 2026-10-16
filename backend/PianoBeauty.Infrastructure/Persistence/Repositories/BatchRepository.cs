using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public class BatchRepository : IBatchRepository
{
    private readonly PianoBeautyDbContext _context;

    public BatchRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<Batch?> GetByIdAsync(long id)
    {
        return await _context.Batches.FindAsync(id);
    }

    public async Task<Batch?> GetByIdWithInstrumentsAsync(long id)
    {
        return await _context.Batches
            .Include(b => b.Supplier)
            .Include(b => b.PurchaseProposal)
            .Include(b => b.ParentBatch)
                .ThenInclude(pb => pb!.BatchItems)
                    .ThenInclude(item => item.InstrumentModel)
                        .ThenInclude(m => m!.Brand)
            .Include(b => b.Instruments)
            .Include(b => b.BatchItems)
                .ThenInclude(item => item.InstrumentType)
            .Include(b => b.BatchItems)
                .ThenInclude(item => item.InstrumentModel)
                    .ThenInclude(m => m!.Brand)
            .Include(b => b.BatchItems)
                .ThenInclude(item => item.SparePart)
            .FirstOrDefaultAsync(b => b.BatchId == id);
    }

    public Task<Batch?> GetByProposalIdAsync(long purchaseProposalId) =>
        _context.Batches.FirstOrDefaultAsync(b => b.PurchaseProposalId == purchaseProposalId);

    public async Task<Batch?> GetByCodeAsync(string code)
    {
        return await _context.Batches
            .FirstOrDefaultAsync(b => b.BatchCode == code);
    }

    public async Task<IReadOnlyList<Batch>> GetAllAsync()
    {
        return await _context.Batches
            .Include(b => b.Supplier)
            .Include(b => b.PurchaseProposal)
            .Include(b => b.ParentBatch)
            .Include(b => b.BatchItems)
            .OrderByDescending(b => b.ReceivedDate ?? b.CreatedAt)
            .ToListAsync();
    }

    public async Task<IReadOnlyList<Batch>> GetBySupplierIdAsync(long supplierId)
    {
        return await _context.Batches
            .Where(b => b.SupplierId == supplierId)
            .Include(b => b.PurchaseProposal)
            .Include(b => b.ParentBatch)
            .Include(b => b.BatchItems)
            .OrderByDescending(b => b.ReceivedDate ?? b.CreatedAt)
            .ToListAsync();
    }

    public async Task<IReadOnlyList<Batch>> GetByParentBatchIdAsync(long parentBatchId)
    {
        return await _context.Batches
            .Where(b => b.ParentBatchId == parentBatchId)
            .Include(b => b.Supplier)
            .Include(b => b.PurchaseProposal)
            .Include(b => b.ParentBatch)
            .Include(b => b.BatchItems)
            .OrderByDescending(b => b.ReceivedDate ?? b.CreatedAt)
            .ToListAsync();
    }

    public async Task<Batch> AddAsync(Batch batch)
    {
        batch.CreatedAt = DateTime.UtcNow;
        batch.UpdatedAt = DateTime.UtcNow;
        _context.Batches.Add(batch);
        await _context.SaveChangesAsync();
        return batch;
    }

    public async Task UpdateAsync(Batch batch)
    {
        batch.UpdatedAt = DateTime.UtcNow;
        _context.Batches.Update(batch);
        await _context.SaveChangesAsync();
    }

    public async Task<bool> ExistsAsync(long id)
    {
        return await _context.Batches.AnyAsync(b => b.BatchId == id);
    }

    public async Task<bool> ExistsByCodeAsync(string code, long? excludeId = null)
    {
        var query = _context.Batches.Where(b => b.BatchCode == code);
        if (excludeId.HasValue)
        {
            query = query.Where(b => b.BatchId != excludeId.Value);
        }
        return await query.AnyAsync();
    }

    public async Task<int> CountAsync()
    {
        return await _context.Batches.CountAsync();
    }

    public Task<int> CountForDateAsync(DateOnly date)
    {
        var from = date.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        var to = from.AddDays(1);
        return _context.Batches.CountAsync(item => item.CreatedAt >= from && item.CreatedAt < to);
    }
}
