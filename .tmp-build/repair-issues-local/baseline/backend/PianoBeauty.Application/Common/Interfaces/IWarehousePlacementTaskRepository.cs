using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

/// <summary>
/// Persistence boundary for the UC-58A warehouse-placement work orders.
/// </summary>
public interface IWarehousePlacementTaskRepository
{
    /// <summary>Returns a page of placement tasks ordered by newest first.</summary>
    Task<IReadOnlyList<WarehousePlacementTask>> GetAllAsync(
        long? receivingRecordId = null,
        long? assignedToUserId = null,
        string? status = null,
        string? search = null,
        int page = 1,
        int pageSize = 20,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Counts the placement tasks matching the same filters, so callers can build a
    /// <c>PagedResult</c> without loading the whole table.
    /// </summary>
    Task<int> CountAsync(
        long? receivingRecordId = null,
        long? assignedToUserId = null,
        string? status = null,
        string? search = null,
        CancellationToken cancellationToken = default);

    /// <summary>Loads one placement task with its items and display relations.</summary>
    Task<WarehousePlacementTask?> GetByIdAsync(
        long warehousePlacementTaskId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Loads one placement task with its items for update. The tracked entity
    /// combined with the <c>Status</c> concurrency token guarantees that two
    /// concurrent staff sessions cannot double-complete the same task: EF issues
    /// the UPDATE with the original status in the WHERE clause, so the loser of
    /// the race gets a <c>DbUpdateConcurrencyException</c>.
    /// </summary>
    Task<WarehousePlacementTask?> GetByIdForUpdateAsync(
        long warehousePlacementTaskId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Returns the newest non-completed task of one receiving record, or
    /// <c>null</c> when the record has no active placement task. Used to enforce
    /// "at most one open task per receiving record".
    /// </summary>
    Task<WarehousePlacementTask?> GetActiveByReceivingRecordIdAsync(
        long receivingRecordId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Generates a unique business code <c>WPT-yyyyMMdd-NNNN</c> by counting the
    /// tasks created on the given UTC date.
    /// </summary>
    Task<int> CountForDateAsync(DateOnly utcDate, CancellationToken cancellationToken = default);

    /// <summary>Persists a new placement task together with its items.</summary>
    Task<WarehousePlacementTask> AddAsync(
        WarehousePlacementTask task,
        CancellationToken cancellationToken = default);

    /// <summary>Updates the mutable fields of a placement task header.</summary>
    Task UpdateAsync(
        WarehousePlacementTask task,
        CancellationToken cancellationToken = default);

    /// <summary>Updates one placement item (status / completion evidence).</summary>
    Task UpdateItemAsync(
        WarehousePlacementTaskItem item,
        CancellationToken cancellationToken = default);
}
