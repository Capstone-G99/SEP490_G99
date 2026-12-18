using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IOutboundOrderRepository
{
    Task<IReadOnlyList<OutboundOrder>> GetAllAsync(CancellationToken cancellationToken = default);
    Task<IReadOnlyList<OutboundOrder>> GetByRepairOrderIdsAsync(
        IReadOnlyCollection<long> repairOrderIds,
        CancellationToken cancellationToken = default);
    Task<OutboundOrder?> GetByIdAsync(long id, CancellationToken cancellationToken = default);
    Task<bool> CodeExistsAsync(
        string code,
        long? excludeId = null,
        CancellationToken cancellationToken = default);
    Task<OutboundOrder> AddAsync(OutboundOrder order, CancellationToken cancellationToken = default);
    Task UpdateAsync(OutboundOrder order, CancellationToken cancellationToken = default);
    Task DeleteAsync(OutboundOrder order, CancellationToken cancellationToken = default);
}
