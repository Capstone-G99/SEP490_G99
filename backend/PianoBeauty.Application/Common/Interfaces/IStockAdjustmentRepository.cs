using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

/// <summary>
/// Persistence boundary for <see cref="StockAdjustment"/> headers (FE6.4 /
/// FE6.5 — UC-62, UC-63, UC-64, UC-66, UC-67). Approving an adjustment appends
/// an <see cref="InventoryTransaction"/>; this repository never mutates or
/// deletes transaction rows (<c>AGENT.md</c> §4 append-only).
/// </summary>
public interface IStockAdjustmentRepository
{
    /// <summary>Returns a page of adjustments ordered by newest first.</summary>
    Task<IReadOnlyList<StockAdjustment>> GetAllAsync(
        long? instrumentId = null,
        string? adjustmentType = null,
        string? status = null,
        DateTime? from = null,
        DateTime? to = null,
        int page = 1,
        int pageSize = 20,
        CancellationToken cancellationToken = default);

    /// <summary>Count of adjustments matching the same filters, so callers can
    /// build a <c>PagedResult</c> without loading the whole table (see <c>AGENT.md</c> §4.2).</summary>
    Task<int> CountAsync(
        long? instrumentId = null,
        string? adjustmentType = null,
        string? status = null,
        DateTime? from = null,
        DateTime? to = null,
        CancellationToken cancellationToken = default);

    /// <summary>Loads one adjustment with the instrument, creator, reviewer and
    /// the transaction appended on approval.</summary>
    Task<StockAdjustment?> GetByIdWithDetailsAsync(
        long stockAdjustmentId,
        CancellationToken cancellationToken = default);

    /// <summary>Generates a unique business code <c>ADJ-yyyyMMdd-NNNN</c> by
    /// counting adjustments created on the given UTC date.</summary>
    Task<int> CountForDateAsync(DateOnly utcDate, CancellationToken cancellationToken = default);

    /// <summary>Adds a new adjustment header in <c>Pending</c> status.</summary>
    Task<StockAdjustment> AddAsync(StockAdjustment adjustment, CancellationToken cancellationToken = default);

    /// <summary>True when the instrument already has an adjustment awaiting
    /// review, so a second one cannot be opened for the same item.</summary>
    Task<bool> HasPendingAsync(long instrumentId, CancellationToken cancellationToken = default);

    /// <summary>Updates the review outcome (status, reviewer, rejection reason,
    /// reference transaction) on an existing adjustment.</summary>
    Task UpdateAsync(StockAdjustment adjustment, CancellationToken cancellationToken = default);
}
