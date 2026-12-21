using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IRepairOrderRepository
{
    Task<IReadOnlyList<RepairOrder>> GetAllAsync(
        long? instrumentId = null,
        long? technicianId = null,
        string? status = null,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<RepairOrder>> GetByInstrumentIdsAsync(
        IEnumerable<long> instrumentIds,
        CancellationToken cancellationToken = default);

    Task<RepairOrder?> GetByIdAsync(
        long repairOrderId,
        CancellationToken cancellationToken = default);

    Task<RepairOrder> AddAsync(
        RepairOrder repairOrder,
        CancellationToken cancellationToken = default);

    Task<bool> TryCancelPendingAsync(
        RepairOrder repairOrder,
        CancellationToken cancellationToken = default);
    Task UpdateAsync(
        RepairOrder repairOrder,
        CancellationToken cancellationToken = default);

    Task UpdateAndRecalculateCostAsync(
        RepairOrder repairOrder,
        CancellationToken cancellationToken = default);
}
