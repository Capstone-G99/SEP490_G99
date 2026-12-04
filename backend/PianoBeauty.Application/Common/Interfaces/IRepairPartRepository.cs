using PianoBeauty.Application.Common.Models;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IRepairPartRepository
{
    Task<IReadOnlyList<RepairPart>> GetAllAsync(
        long? repairDetailId = null,
        long? repairOrderId = null,
        long? instrumentId = null,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<RepairPart>> GetByRepairOrderIdsAsync(
        IReadOnlyCollection<long> repairOrderIds,
        CancellationToken cancellationToken = default);

    Task<RepairPart?> GetByIdAsync(
        long repairPartId,
        CancellationToken cancellationToken = default);

    Task<RepairPart> AddAndRecalculateAsync(
        RepairPart repairPart,
        CancellationToken cancellationToken = default);

    Task UpdateAndRecalculateAsync(
        RepairPart repairPart,
        CancellationToken cancellationToken = default);

    Task<RepairCostCalculation?> GetCostByRepairOrderIdAsync(
        long repairOrderId,
        CancellationToken cancellationToken = default);

    Task<RepairCostCalculation?> GetCostByInstrumentIdAsync(
        long instrumentId,
        CancellationToken cancellationToken = default);
}
