using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class PermissionRepository : IPermissionRepository
{
    private readonly PianoBeautyDbContext _context;

    public PermissionRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public Task<Permission?> GetByIdAsync(
        long permissionId,
        CancellationToken cancellationToken = default)
    {
        return _context.Permissions
            .Include(permission => permission.RolePermissions)
            .ThenInclude(rolePermission => rolePermission.Role)
            .SingleOrDefaultAsync(permission => permission.PermissionId == permissionId, cancellationToken);
    }

    public async Task<IReadOnlyList<Permission>> GetAllAsync(
        CancellationToken cancellationToken = default)
    {
        return await _context.Permissions
            .OrderBy(permission => permission.PermissionCode)
            .ToListAsync(cancellationToken);
    }

    public async Task<Permission> AddAsync(
        Permission permission,
        CancellationToken cancellationToken = default)
    {
        _context.Permissions.Add(permission);
        await _context.SaveChangesAsync(cancellationToken);
        return permission;
    }

    public async Task UpdateAsync(
        Permission permission,
        CancellationToken cancellationToken = default)
    {
        _context.Permissions.Update(permission);
        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteAsync(
        Permission permission,
        CancellationToken cancellationToken = default)
    {
        _context.Permissions.Remove(permission);
        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task<bool> ExistsByCodeAsync(
        string permissionCode,
        long? excludePermissionId = null,
        CancellationToken cancellationToken = default)
    {
        var query = _context.Permissions.Where(permission => permission.PermissionCode == permissionCode);
        if (excludePermissionId.HasValue)
        {
            query = query.Where(permission => permission.PermissionId != excludePermissionId.Value);
        }

        return await query.AnyAsync(cancellationToken);
    }

    public async Task<bool> ExistsByNameAsync(
        string permissionName,
        long? excludePermissionId = null,
        CancellationToken cancellationToken = default)
    {
        var query = _context.Permissions.Where(permission => permission.PermissionName == permissionName);
        if (excludePermissionId.HasValue)
        {
            query = query.Where(permission => permission.PermissionId != excludePermissionId.Value);
        }

        return await query.AnyAsync(cancellationToken);
    }

    public Task<int> CountRolesAsync(
        long permissionId,
        CancellationToken cancellationToken = default)
    {
        return _context.RolePermissions.CountAsync(item => item.PermissionId == permissionId, cancellationToken);
    }

    public async Task<bool> AllExistAsync(
        IReadOnlyCollection<long> permissionIds,
        CancellationToken cancellationToken = default)
    {
        if (permissionIds.Count == 0)
        {
            return true;
        }

        var distinctIds = permissionIds.Distinct().ToList();
        var existingCount = await _context.Permissions
            .CountAsync(permission => distinctIds.Contains(permission.PermissionId), cancellationToken);

        return existingCount == distinctIds.Count;
    }

    public async Task AssignGroupAsync(
        string groupCode,
        IReadOnlyCollection<long> permissionIds,
        CancellationToken cancellationToken = default)
    {
        var selectedIds = permissionIds.Distinct().ToHashSet();
        var affected = await _context.Permissions
            .Where(permission => permission.GroupCode == groupCode || selectedIds.Contains(permission.PermissionId))
            .ToListAsync(cancellationToken);

        foreach (var permission in affected)
        {
            permission.GroupCode = selectedIds.Contains(permission.PermissionId) ? groupCode : null;
        }

        await _context.SaveChangesAsync(cancellationToken);
    }
}
