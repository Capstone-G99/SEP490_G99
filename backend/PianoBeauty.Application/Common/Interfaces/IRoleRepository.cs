using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IRoleRepository
{
    Task<Role?> GetByIdAsync(long roleId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Role>> GetAllAsync(CancellationToken cancellationToken = default);
    Task<Role> AddAsync(Role role, CancellationToken cancellationToken = default);
    Task UpdateAsync(Role role, CancellationToken cancellationToken = default);
    Task DeleteAsync(Role role, CancellationToken cancellationToken = default);
    Task<bool> ExistsByCodeAsync(
        string roleCode,
        long? excludeRoleId = null,
        CancellationToken cancellationToken = default);
    Task<bool> ExistsByNameAsync(
        string roleName,
        long? excludeRoleId = null,
        CancellationToken cancellationToken = default);
    Task<int> CountUsersAsync(long roleId, CancellationToken cancellationToken = default);
    Task<IReadOnlyDictionary<long, int>> CountUsersByRoleAsync(CancellationToken cancellationToken = default);
    Task ReplacePermissionsAsync(
        long roleId,
        IReadOnlyCollection<long> permissionIds,
        CancellationToken cancellationToken = default);
}
