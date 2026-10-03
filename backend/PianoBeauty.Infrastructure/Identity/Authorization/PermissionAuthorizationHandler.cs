using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.Infrastructure.Identity.Authorization;

public sealed class PermissionAuthorizationHandler : AuthorizationHandler<PermissionRequirement>
{
    private readonly PianoBeautyDbContext _dbContext;

    public PermissionAuthorizationHandler(PianoBeautyDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    protected override async Task HandleRequirementAsync(
        AuthorizationHandlerContext context,
        PermissionRequirement requirement)
    {
        var roleCodes = context.User
            .FindAll(ClaimTypes.Role)
            .Select(claim => claim.Value)
            .Concat(context.User.FindAll("role").Select(claim => claim.Value))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();

        if (roleCodes.Length == 0)
        {
            return;
        }

        var hasPermission = await _dbContext.RolePermissions
            .AsNoTracking()
            .AnyAsync(
                rolePermission => roleCodes.Contains(rolePermission.Role.RoleCode)
                    && rolePermission.Permission.PermissionCode == requirement.PermissionCode);

        if (hasPermission)
        {
            context.Succeed(requirement);
        }
    }
}
