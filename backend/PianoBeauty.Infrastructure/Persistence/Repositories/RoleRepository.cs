using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class RoleRepository : IRoleRepository
{
    private readonly PianoBeautyDbContext _context;

    public RoleRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<Role?> GetByIdAsync(
        long roleId,
        CancellationToken cancellationToken = default)
    {
        return await _context.Roles
            .Where(role => Domain.RoleCodes.All.Contains(role.RoleCode))
            .Include(role => role.RolePermissions)
            .ThenInclude(rolePermission => rolePermission.Permission)
            .SingleOrDefaultAsync(role => role.RoleId == roleId, cancellationToken);
    }

    public async Task<IReadOnlyList<Role>> GetAllAsync(
        CancellationToken cancellationToken = default)
    {
        return await _context.Roles
            .Where(role => Domain.RoleCodes.All.Contains(role.RoleCode))
            .Include(role => role.RolePermissions)
            .ThenInclude(rolePermission => rolePermission.Permission)
            .OrderBy(role => role.RoleCode)
            .ToListAsync(cancellationToken);
    }

    public async Task<Role> AddAsync(Role role, CancellationToken cancellationToken = default)
    {
        _context.Roles.Add(role);
        await _context.SaveChangesAsync(cancellationToken);
        return role;
    }

    public async Task UpdateAsync(Role role, CancellationToken cancellationToken = default)
    {
        _context.Roles.Update(role);
        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteAsync(Role role, CancellationToken cancellationToken = default)
    {
        _context.Roles.Remove(role);
        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task<bool> ExistsByCodeAsync(
        string roleCode,
        long? excludeRoleId = null,
        CancellationToken cancellationToken = default)
    {
        var query = _context.Roles.Where(role => role.RoleCode == roleCode);
        if (excludeRoleId.HasValue)
        {
            query = query.Where(role => role.RoleId != excludeRoleId.Value);
        }

        return await query.AnyAsync(cancellationToken);
    }

    public async Task<bool> ExistsByNameAsync(
        string roleName,
        long? excludeRoleId = null,
        CancellationToken cancellationToken = default)
    {
        var query = _context.Roles.Where(role => role.RoleName == roleName);
        if (excludeRoleId.HasValue)
        {
            query = query.Where(role => role.RoleId != excludeRoleId.Value);
        }

        return await query.AnyAsync(cancellationToken);
    }

    public Task<int> CountUsersAsync(
        long roleId,
        CancellationToken cancellationToken = default)
    {
        return _context.Users.CountAsync(user => user.RoleId == roleId, cancellationToken);
    }

    public async Task<IReadOnlyDictionary<long, int>> CountUsersByRoleAsync(
        CancellationToken cancellationToken = default)
    {
        return await _context.Users
            .AsNoTracking()
            .GroupBy(user => user.RoleId)
            .Select(group => new { RoleId = group.Key, Count = group.Count() })
            .ToDictionaryAsync(item => item.RoleId, item => item.Count, cancellationToken);
    }

    public async Task ReplacePermissionsAsync(
        long roleId,
        IReadOnlyCollection<long> permissionIds,
        CancellationToken cancellationToken = default)
    {
        var currentPermissions = await _context.RolePermissions
            .Where(item => item.RoleId == roleId)
            .ToListAsync(cancellationToken);

        _context.RolePermissions.RemoveRange(currentPermissions);

        foreach (var permissionId in permissionIds.Distinct())
        {
            _context.RolePermissions.Add(new RolePermission
            {
                RoleId = roleId,
                PermissionId = permissionId
            });
        }

        await _context.SaveChangesAsync(cancellationToken);
    }
}
