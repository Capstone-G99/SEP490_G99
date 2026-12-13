using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

public static class ReportPermissionUpgrade
{
    // Only initialize the new permission. Existing grants/revocations remain authoritative.
    public static async Task EnsureAsync(PianoBeautyDbContext db)
    {
        if (await db.Permissions.AnyAsync(permission => permission.PermissionCode == PermissionCodes.ReportRead)) return;
        var permission = new Permission
        {
            PermissionCode = PermissionCodes.ReportRead, PermissionName = "Read reports",
            Description = "View report metrics and export loaded report data"
        };
        db.Permissions.Add(permission);
        var owners = await db.Roles.Where(role => role.RoleCode == "BUSINESS_OWNER").ToListAsync();
        foreach (var owner in owners)
            db.RolePermissions.Add(new RolePermission { RoleId = owner.RoleId, Permission = permission });
        await db.SaveChangesAsync();
    }
}
