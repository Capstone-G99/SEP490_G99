using PianoBeauty.Application.Features.Permissions.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Roles.DTOs;

public class RoleDto
{
    public long RoleId { get; set; }
    public string RoleCode { get; set; } = string.Empty;
    public string RoleName { get; set; } = string.Empty;
    public string? Description { get; set; }
}

public class RoleDetailDto : RoleDto
{
    public int UserCount { get; set; }
    public IReadOnlyList<PermissionDto> Permissions { get; set; } = [];
}

public class CreateRoleDto
{
    public string RoleCode { get; set; } = string.Empty;
    public string RoleName { get; set; } = string.Empty;
    public string? Description { get; set; }
}

public class UpdateRoleDto
{
    public string RoleCode { get; set; } = string.Empty;
    public string RoleName { get; set; } = string.Empty;
    public string? Description { get; set; }
}

public class UpdateRolePermissionsDto
{
    public IReadOnlyList<long> PermissionIds { get; set; } = [];
}

public static class RoleMappings
{
    public static RoleDetailDto ToDetailDto(Role role, int userCount)
    {
        return new RoleDetailDto
        {
            RoleId = role.RoleId,
            RoleCode = role.RoleCode,
            RoleName = role.RoleName,
            Description = role.Description,
            UserCount = userCount,
            Permissions = role.RolePermissions
                .Where(item => item.Permission is not null)
                .OrderBy(item => item.Permission.PermissionCode)
                .Select(item => PermissionMappings.ToDto(item.Permission))
                .ToList()
        };
    }

    public static RoleDto ToDto(Role role)
    {
        return new RoleDto
        {
            RoleId = role.RoleId,
            RoleCode = role.RoleCode,
            RoleName = role.RoleName,
            Description = role.Description
        };
    }
}
