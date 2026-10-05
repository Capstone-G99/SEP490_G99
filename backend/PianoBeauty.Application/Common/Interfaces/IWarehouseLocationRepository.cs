using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IWarehouseLocationRepository
{
    Task<WarehouseLocation?> GetByIdAsync(long id);
    Task<WarehouseLocation?> GetByIdWithWarehouseAsync(long id);
    Task<IReadOnlyList<WarehouseLocation>> GetAllAsync();
    Task<IReadOnlyList<WarehouseLocation>> GetByWarehouseIdAsync(long warehouseId);
    Task<IReadOnlyList<WarehouseLocation>> GetByWarehouseIdAndStatusAsync(long warehouseId, bool isActive);
    Task<WarehouseLocation> AddAsync(WarehouseLocation location);
    Task UpdateAsync(WarehouseLocation location);
    Task<bool> ExistsAsync(long id);
    Task<bool> ExistsByWarehouseAndCodeAsync(long warehouseId, string code, long? excludeId = null);
    Task<int> CountAsync();
}
