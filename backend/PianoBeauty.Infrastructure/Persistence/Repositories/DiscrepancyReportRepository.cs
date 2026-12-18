using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

/// <summary>Compatibility stub for the removed PO discrepancy table.</summary>
public sealed class DiscrepancyReportRepository : IDiscrepancyReportRepository
{
    public DiscrepancyReportRepository(PianoBeautyDbContext context)
    {
    }

    public Task<IReadOnlyList<DiscrepancyReport>> GetAllAsync(CancellationToken cancellationToken = default)
    {
        return Task.FromResult<IReadOnlyList<DiscrepancyReport>>(Array.Empty<DiscrepancyReport>());
    }
    public Task<DiscrepancyReport?> GetByIdAsync(long id, CancellationToken cancellationToken = default)
    {
        return Task.FromResult<DiscrepancyReport?>(null);
    }
    public Task<DiscrepancyReport?> GetPendingByReceivingRecordIdAsync(long receivingRecordId, CancellationToken cancellationToken = default)
    {
        return Task.FromResult<DiscrepancyReport?>(null);
    }
    public Task<DiscrepancyReport> AddAsync(DiscrepancyReport report, CancellationToken cancellationToken = default)
    {
        return Removed<DiscrepancyReport>();
    }
    public Task UpdateAsync(DiscrepancyReport report, CancellationToken cancellationToken = default)
    {
        return Removed();
    }

    private static Task<T> Removed<T>()
    {
        return Task.FromException<T>(RemovedException());
    }
    private static Task Removed()
    {
        return Task.FromException(RemovedException());
    }
    private static InvalidOperationException RemovedException()
    {
        return new("PO discrepancy workflow has been removed; use ReceivingInspections.");
    }
}
