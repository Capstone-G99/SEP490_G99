using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

/// <summary>
/// Creates local roles, permissions and accounts required to test authentication and authorization.
/// This seeder is called only when the API runs in Development.
/// </summary>
public static class DevelopmentDataSeeder
{
    public const string AdminEmail = "admin@pianobeauty.local";
    public const string AdminPassword = "PianoDev123!";
    public const string StaffEmail = "staff@pianobeauty.local";
    public const string StaffPassword = "PianoStaff123!";
    public const string ManagerEmail = "manager@pianobeauty.local";
    public const string ManagerPassword = "PianoManager123!";
    public const string TechnicianEmail = "technician@pianobeauty.local";
    public const string TechnicianPassword = "PianoTechnician123!";

    private static readonly SeedRole[] Roles =
    [
        new("ADMIN", "Administrator", "Development administrator role"),
        new("BUSINESS_OWNER", "Business Owner", "Development business owner role"),
        new("WAREHOUSE_MANAGER", "Warehouse Manager", "Development warehouse manager role"),
        new("WAREHOUSE_STAFF", "Warehouse Staff", "Development warehouse staff role"),
        new("REPAIR_TECHNICIAN", "Repair Technician", "Development repair technician role"),
        new("STAFF", "Staff", "Legacy development role from KAN-25")
    ];

    private static readonly SeedPermission[] Permissions =
    [
        new(PermissionCodes.MasterDataRead, "Read master data", "View master data and reference records"),
        new(PermissionCodes.MasterDataWrite, "Write master data", "Create, update and delete master data"),
        new(PermissionCodes.InventoryRead, "Read inventory", "View instruments and inventory records"),
        new(PermissionCodes.InventoryWrite, "Write inventory", "Create, update and delete inventory records")
    ];

    private static readonly IReadOnlyDictionary<string, string[]> RolePermissionMatrix =
        new Dictionary<string, string[]>(StringComparer.OrdinalIgnoreCase)
        {
            ["ADMIN"] =
            [
                PermissionCodes.MasterDataRead,
                PermissionCodes.MasterDataWrite,
                PermissionCodes.InventoryRead,
                PermissionCodes.InventoryWrite
            ],
            ["BUSINESS_OWNER"] =
            [
                PermissionCodes.MasterDataRead,
                PermissionCodes.InventoryRead
            ],
            ["WAREHOUSE_MANAGER"] =
            [
                PermissionCodes.MasterDataRead,
                PermissionCodes.MasterDataWrite,
                PermissionCodes.InventoryRead,
                PermissionCodes.InventoryWrite
            ],
            ["WAREHOUSE_STAFF"] =
            [
                PermissionCodes.MasterDataRead,
                PermissionCodes.InventoryRead,
                PermissionCodes.InventoryWrite
            ],
            ["REPAIR_TECHNICIAN"] =
            [
                PermissionCodes.MasterDataRead,
                PermissionCodes.InventoryRead
            ],
            ["STAFF"] =
            [
                PermissionCodes.MasterDataRead,
                PermissionCodes.InventoryRead,
                PermissionCodes.InventoryWrite
            ]
        };

    public static async Task SeedAsync(IServiceProvider services, CancellationToken cancellationToken = default)
    {
        using var scope = services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
        var passwordHasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher>();

        var roleEntities = new Dictionary<string, Role>(StringComparer.OrdinalIgnoreCase);
        foreach (var seedRole in Roles)
        {
            roleEntities[seedRole.Code] = await GetOrCreateRoleAsync(
                dbContext,
                seedRole.Code,
                seedRole.Name,
                seedRole.Description,
                cancellationToken);
        }

        var permissionEntities = new Dictionary<string, Permission>(StringComparer.OrdinalIgnoreCase);
        foreach (var seedPermission in Permissions)
        {
            permissionEntities[seedPermission.Code] = await GetOrCreatePermissionAsync(
                dbContext,
                seedPermission.Code,
                seedPermission.Name,
                seedPermission.Description,
                cancellationToken);
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        foreach (var rolePermission in RolePermissionMatrix)
        {
            foreach (var permissionCode in rolePermission.Value)
            {
                await AddRolePermissionIfMissingAsync(
                    dbContext,
                    roleEntities[rolePermission.Key].RoleId,
                    permissionEntities[permissionCode].PermissionId,
                    cancellationToken);
            }
        }

        await CreateUserIfMissingAsync(
            dbContext,
            passwordHasher,
            username: "admin",
            email: AdminEmail,
            password: AdminPassword,
            fullName: "Local Administrator",
            roleId: roleEntities["ADMIN"].RoleId,
            cancellationToken);

        await CreateUserIfMissingAsync(
            dbContext,
            passwordHasher,
            username: "staff",
            email: StaffEmail,
            password: StaffPassword,
            fullName: "Local Warehouse Staff",
            roleId: roleEntities["WAREHOUSE_STAFF"].RoleId,
            cancellationToken);

        await CreateUserIfMissingAsync(
            dbContext,
            passwordHasher,
            username: "manager",
            email: ManagerEmail,
            password: ManagerPassword,
            fullName: "Local Warehouse Manager",
            roleId: roleEntities["WAREHOUSE_MANAGER"].RoleId,
            cancellationToken);

        await CreateUserIfMissingAsync(
            dbContext,
            passwordHasher,
            username: "technician",
            email: TechnicianEmail,
            password: TechnicianPassword,
            fullName: "Local Repair Technician",
            roleId: roleEntities["REPAIR_TECHNICIAN"].RoleId,
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    private static async Task<Role> GetOrCreateRoleAsync(
        PianoBeautyDbContext dbContext,
        string roleCode,
        string roleName,
        string description,
        CancellationToken cancellationToken)
    {
        var role = await dbContext.Roles
            .SingleOrDefaultAsync(item => item.RoleCode == roleCode, cancellationToken);

        if (role is not null)
        {
            return role;
        }

        role = new Role
        {
            RoleCode = roleCode,
            RoleName = roleName,
            Description = description
        };

        await dbContext.Roles.AddAsync(role, cancellationToken);
        return role;
    }

    private static async Task<Permission> GetOrCreatePermissionAsync(
        PianoBeautyDbContext dbContext,
        string permissionCode,
        string permissionName,
        string description,
        CancellationToken cancellationToken)
    {
        var permission = await dbContext.Permissions
            .SingleOrDefaultAsync(item => item.PermissionCode == permissionCode, cancellationToken);

        if (permission is not null)
        {
            return permission;
        }

        permission = new Permission
        {
            PermissionCode = permissionCode,
            PermissionName = permissionName,
            Description = description
        };

        await dbContext.Permissions.AddAsync(permission, cancellationToken);
        return permission;
    }

    private static async Task AddRolePermissionIfMissingAsync(
        PianoBeautyDbContext dbContext,
        long roleId,
        long permissionId,
        CancellationToken cancellationToken)
    {
        var exists = await dbContext.RolePermissions
            .AnyAsync(
                item => item.RoleId == roleId && item.PermissionId == permissionId,
                cancellationToken);

        if (!exists)
        {
            await dbContext.RolePermissions.AddAsync(
                new RolePermission
                {
                    RoleId = roleId,
                    PermissionId = permissionId
                },
                cancellationToken);
        }
    }

    private static async Task CreateUserIfMissingAsync(
        PianoBeautyDbContext dbContext,
        IPasswordHasher passwordHasher,
        string username,
        string email,
        string password,
        string fullName,
        long roleId,
        CancellationToken cancellationToken)
    {
        var exists = await dbContext.Users
            .AnyAsync(item => item.Email == email || item.Username == username, cancellationToken);

        if (exists)
        {
            return;
        }

        var now = DateTime.UtcNow;
        await dbContext.Users.AddAsync(new User
        {
            Username = username,
            Email = email,
            PasswordHash = passwordHasher.Hash(password),
            FullName = fullName,
            RoleId = roleId,
            IsActive = true,
            FailedLoginAttempts = 0,
            LockedUntil = null,
            CreatedAt = now,
            UpdatedAt = now
        }, cancellationToken);
    }

    private sealed record SeedRole(string Code, string Name, string Description);

    private sealed record SeedPermission(string Code, string Name, string Description);
}
