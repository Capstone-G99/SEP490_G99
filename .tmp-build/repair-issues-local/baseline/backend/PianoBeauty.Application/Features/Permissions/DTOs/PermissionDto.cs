using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Permissions.DTOs;

public class PermissionDto
{
    public long PermissionId { get; set; }
    public string PermissionCode { get; set; } = string.Empty;
    public string PermissionName { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? GroupCode { get; set; }
}

public class PermissionDetailDto : PermissionDto
{
    public int RoleCount { get; set; }
}

public class CreatePermissionDto
{
    public string PermissionCode { get; set; } = string.Empty;
    public string PermissionName { get; set; } = string.Empty;
    public string? Description { get; set; }
}

public class UpdatePermissionDto
{
    public string PermissionCode { get; set; } = string.Empty;
    public string PermissionName { get; set; } = string.Empty;
    public string? Description { get; set; }
}

public static class PermissionMappings
{
    public static PermissionDto ToDto(Permission permission)
    {
        return new PermissionDto
        {
            PermissionId = permission.PermissionId,
            PermissionCode = permission.PermissionCode,
            PermissionName = permission.PermissionName,
            Description = permission.Description,
            GroupCode = permission.GroupCode
        };
    }

    public static PermissionDetailDto ToDetailDto(Permission permission, int roleCount)
    {
        return new PermissionDetailDto
        {
            PermissionId = permission.PermissionId,
            PermissionCode = permission.PermissionCode,
            PermissionName = permission.PermissionName,
            Description = permission.Description,
            GroupCode = permission.GroupCode,
            RoleCount = roleCount
        };
    }
}
