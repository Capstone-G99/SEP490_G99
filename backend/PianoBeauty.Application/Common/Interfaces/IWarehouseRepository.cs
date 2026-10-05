using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IWarehouseRepository
{
    Task<Warehouse?> GetByIdAsync(long id);
    Task<Warehouse?> GetByCodeAsync(string code);
    Task<IReadOnlyList<Warehouse>> GetAllAsync();
    Task<IReadOnlyList<Warehouse>> GetByStatusAsync(string status);
    Task<Warehouse> AddAsync(Warehouse warehouse);
    Task UpdateAsync(Warehouse warehouse);
    Task<bool> ExistsAsync(long id);
    Task<bool> ExistsByCodeAsync(string code, long? excludeId = null);
    Task<bool> ExistsByNameAsync(string name, long? excludeId = null);
    Task<int> CountAsync();
}
