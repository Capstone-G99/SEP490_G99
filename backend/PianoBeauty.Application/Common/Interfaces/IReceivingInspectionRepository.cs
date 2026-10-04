using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

/// <summary>
/// Persistence boundary for the final receiving inspection result
/// (FE6.2 / UC-59, UC-60). Distinct from <see cref="IInspectionRepository"/>
/// which manages post-repair quality checks (KAN-28).
/// </summary>
public interface IReceivingInspectionRepository
{
    Task<ReceivingInspection?> GetLatestForRecordAsync(
        long receivingRecordId,
        CancellationToken cancellationToken = default);

    Task<ReceivingInspection> AddAsync(
        ReceivingInspection inspection,
        CancellationToken cancellationToken = default);

    Task<bool> UserExistsAsync(long userId, CancellationToken cancellationToken = default);
}
