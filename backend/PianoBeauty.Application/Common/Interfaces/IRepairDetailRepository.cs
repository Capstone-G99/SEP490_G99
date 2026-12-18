using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IRepairDetailRepository
{
    Task<Dictionary<long, string?>> GetLatestTypesAsync(
        IReadOnlyList<long> repairOrderIds,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<RepairDetail>> GetAllAsync(
        long? repairOrderId = null,
        string? status = null,
        CancellationToken cancellationToken = default);

    Task<RepairDetail?> GetByIdAsync(
        long repairDetailId,
        CancellationToken cancellationToken = default);

    Task<RepairDetail> AddAsync(
        RepairDetail repairDetail,
        CancellationToken cancellationToken = default);

    Task UpdateAsync(
        RepairDetail repairDetail,
        CancellationToken cancellationToken = default);
}
