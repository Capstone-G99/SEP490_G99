using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IDiscrepancyReportRepository
{
    Task<IReadOnlyList<DiscrepancyReport>> GetAllAsync(CancellationToken cancellationToken = default);
    Task<DiscrepancyReport?> GetByIdAsync(long id, CancellationToken cancellationToken = default);
    Task<DiscrepancyReport?> GetPendingByReceivingRecordIdAsync(long receivingRecordId, CancellationToken cancellationToken = default);
    Task<DiscrepancyReport> AddAsync(DiscrepancyReport report, CancellationToken cancellationToken = default);
    Task UpdateAsync(DiscrepancyReport report, CancellationToken cancellationToken = default);
}
