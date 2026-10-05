using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

/// <summary>
/// Persistence boundary for the append-only <see cref="InventoryTransaction"/> log.
/// Receiving workflow writes <c>Receipt</c> transactions when a <see cref="ReceivingInspection"/>
/// passes (see <c>AGENT.md</c> §4 — append-only, never update/delete).
///
/// The interface exposes <b>read</b> members for the search / history screens
/// (FE1.2 UC-06 and FE2.1 specs/api-contracts.md §3.5, §4.4) but deliberately
/// offers no update or delete member: correcting a mistake means appending a
/// compensating row, never rewriting history.
/// </summary>
public interface IInventoryTransactionRepository
{
    /// <summary>
    /// Returns a page of the movement log, newest first, for the searchable
    /// transaction grid (specs/api-contracts.md §4.4). Filters combine with AND:
    /// <c>instrumentId</c> (exact), <c>transactionType</c> (exact string match,
    /// not validated against a whitelist so historical rows stay findable),
    /// the inclusive <c>from</c> / <c>to</c> window on <c>TransactionDate</c>,
    /// <c>warehouseId</c> (matches either the origin or the destination
    /// warehouse) and <c>performedBy</c> (exact user id).
    /// Order: <c>TransactionDate</c> descending, tie-broken by
    /// <c>InventoryTransactionId</c> descending so paging is stable.
    /// </summary>
    /// <param name="instrumentId">Restrict to one instrument when supplied.</param>
    /// <param name="transactionType">Restrict to one <c>TransactionType</c> value when supplied.</param>
    /// <param name="from">Inclusive lower bound on <c>TransactionDate</c>.</param>
    /// <param name="to">Inclusive upper bound on <c>TransactionDate</c>.</param>
    /// <param name="warehouseId">Restrict to rows whose origin <b>or</b> destination warehouse matches.</param>
    /// <param name="performedBy">Restrict to rows appended by this user.</param>
    /// <param name="page">1-based page number. Callers are expected to have clamped it already.</param>
    /// <param name="pageSize">Rows per page, 1–100. Callers are expected to have clamped it already.</param>
    /// <param name="cancellationToken">Token hủy từ pipeline.</param>
    /// <returns>Một trang giao dịch đã nạp kèm navigation để map sang DTO.</returns>
    Task<IReadOnlyList<InventoryTransaction>> GetAllAsync(
        long? instrumentId = null,
        string? transactionType = null,
        DateTime? from = null,
        DateTime? to = null,
        long? warehouseId = null,
        long? performedBy = null,
        int page = 1,
        int pageSize = 20,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Counts the rows matching the exact same filter set as
    /// <see cref="GetAllAsync"/>, so handlers can build a <c>PagedResult</c>
    /// without loading the whole append-only log.
    /// </summary>
    /// <param name="instrumentId">Restrict to one instrument when supplied.</param>
    /// <param name="transactionType">Restrict to one <c>TransactionType</c> value when supplied.</param>
    /// <param name="from">Inclusive lower bound on <c>TransactionDate</c>.</param>
    /// <param name="to">Inclusive upper bound on <c>TransactionDate</c>.</param>
    /// <param name="warehouseId">Restrict to rows whose origin <b>or</b> destination warehouse matches.</param>
    /// <param name="performedBy">Restrict to rows appended by this user.</param>
    /// <param name="cancellationToken">Token hủy từ pipeline.</param>
    /// <returns>Tổng số bản ghi khớp bộ lọc.</returns>
    Task<int> CountAsync(
        long? instrumentId = null,
        string? transactionType = null,
        DateTime? from = null,
        DateTime? to = null,
        long? warehouseId = null,
        long? performedBy = null,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Returns <b>every</b> transaction of one instrument in chronological order
    /// (oldest first) for the instrument history timeline (FE1.2 / UC-06). The
    /// list is not paged: a single instrument's history is expected to be short,
    /// and the FE timeline needs the full ordering to draw the vertical track.
    /// </summary>
    /// <param name="instrumentId">Id của instrument cần lịch sử.</param>
    /// <param name="cancellationToken">Token hủy từ pipeline.</param>
    /// <returns>Các giao dịch của instrument, sắp xếp tăng dần theo thời gian.</returns>
    Task<IReadOnlyList<InventoryTransaction>> GetByInstrumentAsync(
        long instrumentId,
        CancellationToken cancellationToken = default);

    Task<InventoryTransaction> AddAsync(
        InventoryTransaction transaction,
        CancellationToken cancellationToken = default);
}
