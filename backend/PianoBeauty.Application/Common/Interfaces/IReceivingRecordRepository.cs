using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

/// <summary>
/// Persistence boundary for <see cref="ReceivingRecord"/> aggregates (FE6.1).
/// </summary>
public interface IReceivingRecordRepository
{
    /// <summary>Returns a page of receiving records ordered by newest first.</summary>
    Task<IReadOnlyList<ReceivingRecord>> GetAllAsync(
        long? supplierId = null,
        long? warehouseId = null,
        string? status = null,
        string? search = null,
        int page = 1,
        int pageSize = 20,
        CancellationToken cancellationToken = default);

    /// <summary>Count of records matching the same filters, so callers can build a
    /// <c>PagedResult</c> without loading the whole table (see <c>AGENT.md</c> §4.2).</summary>
    Task<int> CountAsync(
        long? supplierId = null,
        long? warehouseId = null,
        string? status = null,
        string? search = null,
        CancellationToken cancellationToken = default);

    /// <summary>Loads the aggregate with all <c>ReceivingInstrument</c> lines and any <c>ReceivingInspection</c> result.</summary>
    Task<ReceivingRecord?> GetByIdWithDetailsAsync(
        long receivingRecordId,
        CancellationToken cancellationToken = default);
    Task<IReadOnlyList<ReceivingRecord>> GetByIdsWithDetailsAsync(
        IReadOnlyCollection<long> receivingRecordIds,
        CancellationToken cancellationToken = default);

    /// <summary>Generates a unique business code <c>RCV-yyyyMMdd-NNNN</c> by counting records created on the given UTC date.</summary>
    Task<int> CountForDateAsync(DateOnly utcDate, CancellationToken cancellationToken = default);

    /// <summary>Adds a new receiving record header (no lines yet).</summary>
    Task<ReceivingRecord> AddAsync(ReceivingRecord record, CancellationToken cancellationToken = default);

    /// <summary>Updates mutable fields on the header (notes, status).</summary>
    Task UpdateAsync(ReceivingRecord record, CancellationToken cancellationToken = default);

    /// <summary>Removes a receiving record header (used when rolling back an intake).</summary>
    Task RemoveAsync(ReceivingRecord record, CancellationToken cancellationToken = default);

    Task<bool> ExistsAsync(long receivingRecordId, CancellationToken cancellationToken = default);

    Task<bool> SupplierExistsAsync(long supplierId, CancellationToken cancellationToken = default);

    Task<bool> BatchExistsAsync(long batchId, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<ReceivingRecord>> GetByBatchIdAsync(long batchId, CancellationToken cancellationToken = default);

}
