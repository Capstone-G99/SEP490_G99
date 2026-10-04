using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

/// <summary>
/// Persistence boundary for the append-only <see cref="InventoryTransaction"/> log.
/// Receiving workflow writes <c>Receipt</c> transactions when a <see cref="ReceivingInspection"/>
/// passes (see <c>AGENT.md</c> §4 — append-only, never update/delete).
/// </summary>
public interface IInventoryTransactionRepository
{
    Task<InventoryTransaction> AddAsync(
        InventoryTransaction transaction,
        CancellationToken cancellationToken = default);
}
