using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class DiscrepancyReportRepository : IDiscrepancyReportRepository
{
    private readonly PianoBeautyDbContext _context;

    public DiscrepancyReportRepository(PianoBeautyDbContext context) => _context = context;

    public async Task<IReadOnlyList<DiscrepancyReport>> GetAllAsync(CancellationToken cancellationToken = default) =>
        await HydratedQuery().AsNoTracking().OrderByDescending(item => item.CreatedAt).ToListAsync(cancellationToken);

    public Task<DiscrepancyReport?> GetByIdAsync(long id, CancellationToken cancellationToken = default) =>
        HydratedQuery().SingleOrDefaultAsync(item => item.DiscrepancyReportId == id, cancellationToken);

    public Task<DiscrepancyReport?> GetPendingByReceivingRecordIdAsync(long receivingRecordId, CancellationToken cancellationToken = default) =>
        HydratedQuery().SingleOrDefaultAsync(item => item.ReceivingRecordId == receivingRecordId &&
            (item.Status == "PendingBusinessOwner" || item.Status == "ApprovedForSupplement" || item.Status == "RejectedSupplement"), cancellationToken);

    public async Task<DiscrepancyReport> AddAsync(DiscrepancyReport report, CancellationToken cancellationToken = default)
    {
        _context.DiscrepancyReports.Add(report);
        await _context.SaveChangesAsync(cancellationToken);
        return report;
    }

    public async Task UpdateAsync(DiscrepancyReport report, CancellationToken cancellationToken = default)
    {
        report.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(cancellationToken);
    }

    private IQueryable<DiscrepancyReport> HydratedQuery() =>
        _context.DiscrepancyReports
            .Include(item => item.Batch)
                .ThenInclude(batch => batch!.BatchItems)
                    .ThenInclude(batchItem => batchItem.SparePart)
            .Include(item => item.Batch)
                .ThenInclude(batch => batch!.BatchItems)
                    .ThenInclude(batchItem => batchItem.InstrumentType)
            .Include(item => item.Batch)
                .ThenInclude(batch => batch!.BatchItems)
                    .ThenInclude(batchItem => batchItem.InstrumentModel)
            .Include(item => item.ReceivingRecord)
                .ThenInclude(record => record!.QuantityEntries)
                    .ThenInclude(entry => entry.InstrumentType)
            .Include(item => item.ReceivingRecord)
                .ThenInclude(record => record!.QuantityEntries)
                    .ThenInclude(entry => entry.Model)
            .Include(item => item.ReceivingRecord)
                .ThenInclude(record => record!.QuantityEntries)
                    .ThenInclude(entry => entry.BatchItem)
            .Include(item => item.ReceivingRecord)
                .ThenInclude(record => record!.Instruments)
                    .ThenInclude(instrument => instrument.InstrumentType)
            .Include(item => item.ReceivingRecord)
                .ThenInclude(record => record!.Instruments)
                    .ThenInclude(instrument => instrument.Model)
            .Include(item => item.ReceivingRecord)
                .ThenInclude(record => record!.Batch)
                    .ThenInclude(batch => batch!.BatchItems)
                        .ThenInclude(batchItem => batchItem.InstrumentType)
            .Include(item => item.ReceivingRecord)
                .ThenInclude(record => record!.Batch)
                    .ThenInclude(batch => batch!.BatchItems)
                        .ThenInclude(batchItem => batchItem.InstrumentModel)
            .Include(item => item.ReceivingRecord)
                .ThenInclude(record => record!.Batch)
                    .ThenInclude(batch => batch!.BatchItems)
                        .ThenInclude(batchItem => batchItem.SparePart)
            .Include(item => item.CreatedByUser)
            .Include(item => item.ReviewedByUser)
            .Include(item => item.SupplementalBatch);
}
