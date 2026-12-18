using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IWarehouseLocationRepository
{
    Task<WarehouseLocation> GetOrCreatePickingWorkspaceAsync(CancellationToken cancellationToken = default);
    Task<bool> HasStockOrPendingMovementAsync(
        IEnumerable<long> locationIds,
        CancellationToken cancellationToken = default);
    Task<IReadOnlyList<PianoBeauty.Application.Features.WarehouseLocations.DTOs.LocationPartStockDto>> GetPartStockAsync(
        IEnumerable<long> locationIds,
        CancellationToken cancellationToken = default);
    Task<WarehouseLocation?> GetByIdAsync(long id);
    /// <summary>
    /// Reads and locks one location row for the lifetime of the current database
    /// transaction. Call only from inside <see cref="IUnitOfWork.ExecuteInTransactionAsync"/>.
    /// </summary>
    Task<WarehouseLocation?> GetByIdForUpdateAsync(long id, CancellationToken cancellationToken = default);
    /// <summary>
    /// Locks and returns every active instrument cell for one atomic smart-arrangement apply.
    /// Call only from inside <see cref="IUnitOfWork.ExecuteInTransactionAsync"/>.
    /// </summary>
    Task<IReadOnlyList<WarehouseLocation>> GetActiveInstrumentLocationsForUpdateAsync(
        CancellationToken cancellationToken = default);
    /// <summary>Lấy vị trí theo mã, bao gồm cả bản ghi đã xóa mềm.</summary>
    Task<WarehouseLocation?> GetByCodeAsync(string code);
    Task<WarehouseLocation?> GetByIdWithWarehouseAsync(long id);
    Task<IReadOnlyList<WarehouseLocation>> GetAllAsync();
    Task<IReadOnlyList<WarehouseLocation>> GetByStatusAsync(bool isActive);
    Task<IReadOnlyList<WarehouseLocation>> GetByWarehouseIdAsync(long warehouseId);
    Task<IReadOnlyList<WarehouseLocation>> GetByWarehouseIdAndStatusAsync(long warehouseId, bool isActive);
    /// <summary>Lấy locations kèm số lượng Instrument và Box/Container, sort tăng dần theo số lượng.</summary>
    Task<IReadOnlyList<(WarehouseLocation Location, int InstrumentCount, int BoxCount)>> GetWithCountAsync();
    Task<IReadOnlyDictionary<long, PianoBeauty.Application.Features.WarehouseLocations.DTOs.InstrumentLocationHoldDto>> GetInstrumentHoldsAsync(CancellationToken cancellationToken = default);
    Task<IReadOnlyList<(WarehouseLocation Location, int InstrumentCount, int BoxCount)>> GetByWarehouseIdWithCountAsync(long warehouseId);
    Task<WarehouseLocation> AddAsync(WarehouseLocation location);
    Task UpdateAsync(WarehouseLocation location);
    Task<bool> ExistsAsync(long id);
    Task<bool> ExistsByCodeAsync(string code, long? excludeId = null);
    Task<int> CountAsync();
    /// <summary>Lấy danh sách thùng/container từ phiếu nhập kho xếp tại các vị trí.</summary>
    Task<IReadOnlyList<(long LocationId, long ReceivingQuantityEntryId, string ContainerName, string? Notes, long ReceivingRecordId, string? ReceivingCode, int Quantity, string? ItemName, DateTime ReceivedAt)>> GetContainersByLocationIdsAsync(
        IEnumerable<long> locationIds,
        CancellationToken cancellationToken = default);
}
