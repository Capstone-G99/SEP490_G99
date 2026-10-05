using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface ISupplierRepository
{
    Task<Supplier?> GetByIdAsync(long id);
    Task<Supplier?> GetByCodeAsync(string code);
    Task<IReadOnlyList<Supplier>> GetAllAsync();
    Task<IReadOnlyList<Supplier>> GetByStatusAsync(string status);
    Task<Supplier> AddAsync(Supplier supplier);
    Task UpdateAsync(Supplier supplier);
    Task<bool> ExistsAsync(long id);
    Task<bool> ExistsByCodeAsync(string code, long? excludeId = null);
    Task<bool> ExistsByNameAsync(string name, long? excludeId = null);
    Task<int> CountAsync();
}
