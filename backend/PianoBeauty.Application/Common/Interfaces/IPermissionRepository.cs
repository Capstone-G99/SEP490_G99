using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IPermissionRepository
{
    Task<Permission?> GetByIdAsync(long permissionId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Permission>> GetAllAsync(CancellationToken cancellationToken = default);
    Task<Permission> AddAsync(Permission permission, CancellationToken cancellationToken = default);
    Task UpdateAsync(Permission permission, CancellationToken cancellationToken = default);
    Task DeleteAsync(Permission permission, CancellationToken cancellationToken = default);
    Task<bool> ExistsByCodeAsync(
        string permissionCode,
        long? excludePermissionId = null,
        CancellationToken cancellationToken = default);
    Task<bool> ExistsByNameAsync(
        string permissionName,
        long? excludePermissionId = null,
        CancellationToken cancellationToken = default);
    Task<int> CountRolesAsync(long permissionId, CancellationToken cancellationToken = default);
    Task<bool> AllExistAsync(
        IReadOnlyCollection<long> permissionIds,
        CancellationToken cancellationToken = default);
    Task AssignGroupAsync(
        string groupCode,
        IReadOnlyCollection<long> permissionIds,
        CancellationToken cancellationToken = default);
}
