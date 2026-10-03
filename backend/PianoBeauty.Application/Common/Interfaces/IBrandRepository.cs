using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IBrandRepository
{
    Task<Brand?> GetByIdAsync(long id);
    Task<Brand?> GetByNameAsync(string name);
    Task<IReadOnlyList<Brand>> GetAllAsync();
    Task<Brand> AddAsync(Brand brand);
    Task UpdateAsync(Brand brand);
    Task<bool> ExistsAsync(long id);
    Task<bool> ExistsByNameAsync(string name, long? excludeId = null);
    Task<int> CountAsync();
}
