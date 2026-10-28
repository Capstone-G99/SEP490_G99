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
    public const string SaleEmail = "sale@pianobeauty.local";
    public const string SalePassword = "PianoSale123!";

    private static readonly SeedRole[] Roles =
    [
        new("ADMIN", "Administrator", "Development administrator role"),
        new("BUSINESS_OWNER", "Owner", "Business owner and warehouse management"),
        new("ACCOUNTANT", "Accountant", "Cash, payroll and financial reports"),
        new("WAREHOUSE_STAFF", "Warehouse Staff", "Development warehouse staff role"),
        new("REPAIR_TECHNICIAN", "Repair Technician", "Development repair technician role"),
        new("SALE_STAFF", "Sale Staff", "Sales staff creating order handovers"),
        new("STAFF", "Staff", "Legacy development role from KAN-25")
    ];

    private static readonly SeedPermission[] Permissions =
    [
        new(PermissionCodes.MasterDataRead, "Read master data", "View master data and reference records"),
        new(PermissionCodes.MasterDataWrite, "Write master data", "Create, update and delete master data"),
        new(PermissionCodes.InventoryRead, "Read inventory", "View instruments and inventory records"),
        new(PermissionCodes.InventoryWrite, "Write inventory", "Create, update and delete inventory records"),
        new(PermissionCodes.InventoryAdjustApprove, "Approve stock adjustments", "Approve or reject one-off stock adjustments (UC-66, UC-67)"),
        new(PermissionCodes.InspectionRead, "Read inspections", "View inspection records and inspection items"),
        new(PermissionCodes.InspectionWrite, "Write inspections", "Create and update inspection records and items"),
        new(PermissionCodes.RepairRead, "Read repairs", "View repair orders and repair details"),
        new(PermissionCodes.RepairWrite, "Write repairs", "Create and update repair orders and repair details"),
        new(PermissionCodes.RepairComplete, "Complete repairs", "Complete repair orders and recalculate instrument cost"),
        new(PermissionCodes.UserManage, "Manage users", "Create, update, deactivate and assign roles to users"),
        new(PermissionCodes.RoleManage, "Manage roles", "Create, update and delete roles and their permissions"),
        new(PermissionCodes.PermissionManage, "Manage permissions", "Create, update and delete permissions"),
        new(PermissionCodes.SparePartNoteManage, "Manage spare-part notes", "Create, update, delete and convert Spare Part notes into purchase proposals")
    ];

    private static readonly IReadOnlyDictionary<string, string[]> RolePermissionMatrix =
        new Dictionary<string, string[]>(StringComparer.OrdinalIgnoreCase)
        {
            ["ADMIN"] =
            [
                PermissionCodes.MasterDataRead,
                PermissionCodes.MasterDataWrite,
                PermissionCodes.InventoryRead,
                PermissionCodes.InventoryWrite,
                PermissionCodes.InventoryAdjustApprove,
                PermissionCodes.InspectionRead,
                PermissionCodes.InspectionWrite,
                PermissionCodes.RepairRead,
                PermissionCodes.RepairWrite,
                PermissionCodes.RepairComplete,
                PermissionCodes.UserManage,
                PermissionCodes.RoleManage,
                PermissionCodes.PermissionManage,
                PermissionCodes.SparePartNoteManage
            ],
            ["BUSINESS_OWNER"] =
            [
                PermissionCodes.MasterDataRead,
                PermissionCodes.MasterDataWrite,
                PermissionCodes.InventoryRead,
                PermissionCodes.InventoryWrite,
                PermissionCodes.InventoryAdjustApprove,
                PermissionCodes.InspectionRead,
                PermissionCodes.InspectionWrite,
                PermissionCodes.RepairRead,
                PermissionCodes.RepairWrite,
                PermissionCodes.RepairComplete,
                PermissionCodes.SparePartNoteManage,
                PermissionCodes.UserManage,
                PermissionCodes.RoleManage,
                PermissionCodes.PermissionManage
            ],
            ["ACCOUNTANT"] = [PermissionCodes.InventoryRead, PermissionCodes.MasterDataRead],
            ["SALE_STAFF"] = [PermissionCodes.MasterDataRead, PermissionCodes.InventoryRead],
            ["WAREHOUSE_STAFF"] =
            [
                PermissionCodes.MasterDataRead,
                PermissionCodes.InventoryRead,
                PermissionCodes.InventoryWrite,
                PermissionCodes.InspectionRead,
                PermissionCodes.InspectionWrite,
                PermissionCodes.RepairRead
            ],
            ["REPAIR_TECHNICIAN"] =
            [
                PermissionCodes.MasterDataRead,
                PermissionCodes.InventoryRead,
                PermissionCodes.InventoryWrite,
                PermissionCodes.InspectionRead,
                PermissionCodes.InspectionWrite,
                PermissionCodes.RepairRead,
                PermissionCodes.RepairWrite,
                PermissionCodes.RepairComplete
            ],
            ["STAFF"] =
            [
                PermissionCodes.MasterDataRead,
                PermissionCodes.InventoryRead,
                PermissionCodes.InventoryWrite,
                PermissionCodes.InspectionRead,
                PermissionCodes.InspectionWrite,
                PermissionCodes.RepairRead,
                PermissionCodes.RepairWrite,
                PermissionCodes.RepairComplete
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
            roleId: roleEntities["BUSINESS_OWNER"].RoleId,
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

        await CreateUserIfMissingAsync(
            dbContext,
            passwordHasher,
            username: "sale",
            email: SaleEmail,
            password: SalePassword,
            fullName: "Nguyễn Văn Bán Hàng (Sale)",
            roleId: roleEntities["SALE_STAFF"].RoleId,
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);

        // Master data auto-seeding disabled to keep database clean (only users/roles/permissions)
        /*
        // Ensure default warehouse locations exist (Instruments by Zone; Spare Parts by Zone/Aisle/Rack/BoxCode)
        if (!await dbContext.WarehouseLocations.AnyAsync(cancellationToken))
        {
            dbContext.WarehouseLocations.AddRange(
                // 1. Vị trí lưu trữ nhạc cụ: Chỉ sắp xếp theo Zone
                new WarehouseLocation
                {
                    LocationCode = "INS-ZA-01",
                    LocationName = "Vị trí Grand 01",
                    LocationType = "INSTRUMENT",
                    Zone = "Khu Vực Grand Piano",
                    Description = "Vị trí đặt đàn Grand piano",
                    IsActive = true
                },
                new WarehouseLocation
                {
                    LocationCode = "INS-ZA-02",
                    LocationName = "Vị trí Grand 02",
                    LocationType = "INSTRUMENT",
                    Zone = "Khu Vực Grand Piano",
                    Description = "Vị trí đặt đàn Grand piano",
                    IsActive = true
                },
                new WarehouseLocation
                {
                    LocationCode = "INS-ZA-03",
                    LocationName = "Vị trí Grand 03",
                    LocationType = "INSTRUMENT",
                    Zone = "Khu Vực Grand Piano",
                    Description = "Vị trí đặt đàn Grand piano",
                    IsActive = true
                },
                new WarehouseLocation
                {
                    LocationCode = "INS-ZB-01",
                    LocationName = "Vị trí Upright 01",
                    LocationType = "INSTRUMENT",
                    Zone = "Khu Vực Upright Piano",
                    Description = "Vị trí đặt đàn Upright piano",
                    IsActive = true
                },
                new WarehouseLocation
                {
                    LocationCode = "INS-ZB-02",
                    LocationName = "Vị trí Upright 02",
                    LocationType = "INSTRUMENT",
                    Zone = "Khu Vực Upright Piano",
                    Description = "Vị trí đặt đàn Upright piano",
                    IsActive = true
                },
                new WarehouseLocation
                {
                    LocationCode = "INS-ZB-03",
                    LocationName = "Vị trí Upright 03",
                    LocationType = "INSTRUMENT",
                    Zone = "Khu Vực Upright Piano",
                    Description = "Vị trí đặt đàn Upright piano",
                    IsActive = true
                },

                // 2. Vị trí lưu trữ linh kiện: Sắp xếp theo Zone, Aisle (dãy), Rack (kệ)
                new WarehouseLocation
                {
                    LocationCode = "LK-ZA-A1-R1",
                    LocationName = "Kệ R1 - Dãy 01",
                    LocationType = "SPARE_PART",
                    Zone = "Khu Vực Linh Kiện A",
                    Aisle = "Dãy 01",
                    Rack = "Kệ R1",
                    QuantityBox = 20,
                    Description = "Kệ lưu trữ linh kiện nhập kho",
                    IsActive = true
                },
                new WarehouseLocation
                {
                    LocationCode = "LK-ZA-A1-R2",
                    LocationName = "Kệ R2 - Dãy 01",
                    LocationType = "SPARE_PART",
                    Zone = "Khu Vực Linh Kiện A",
                    Aisle = "Dãy 01",
                    Rack = "Kệ R2",
                    QuantityBox = 20,
                    Description = "Kệ lưu trữ linh kiện nhập kho",
                    IsActive = true
                },
                new WarehouseLocation
                {
                    LocationCode = "LK-ZB-A2-R1",
                    LocationName = "Kệ R1 - Dãy 02",
                    LocationType = "SPARE_PART",
                    Zone = "Khu Vực Linh Kiện B",
                    Aisle = "Dãy 02",
                    Rack = "Kệ R1",
                    QuantityBox = 20,
                    Description = "Kệ lưu trữ linh kiện nhập kho",
                    IsActive = true
                },
                new WarehouseLocation
                {
                    LocationCode = "PK-ZA-01",
                    LocationName = "Kệ Phụ Kiện 01 (Ghế đàn)",
                    LocationType = "ACCESSORY",
                    Zone = "Khu Vực Phụ Kiện",
                    Aisle = "Dãy PK",
                    Rack = "Kệ PK1",
                    QuantityBox = 50,
                    Description = "Kệ lưu trữ ghế piano, khăn phủ đàn",
                    IsActive = true
                },
                new WarehouseLocation
                {
                    LocationCode = "PK-ZA-02",
                    LocationName = "Kệ Phụ Kiện 02 (Phụ kiện khác)",
                    LocationType = "ACCESSORY",
                    Zone = "Khu Vực Phụ Kiện",
                    Aisle = "Dãy PK",
                    Rack = "Kệ PK2",
                    QuantityBox = 50,
                    Description = "Kệ lưu trữ máy đập nhịp, ống sấy, chén kê chân",
                    IsActive = true
                }
            );
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        */

        // Default suppliers disabled to allow testing clean slate

        // Ensure default instrument types exist
        if (!await dbContext.InstrumentTypes.AnyAsync(cancellationToken))
        {
            dbContext.InstrumentTypes.AddRange(
                new InstrumentType
                {
                    TypeName = "Grand Piano",
                    Description = "Đàn Grand Piano (Đại dương cầm)",
                    IsActive = true,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                },
                new InstrumentType
                {
                    TypeName = "Upright Piano",
                    Description = "Đàn Upright Piano (Đàn đứng)",
                    IsActive = true,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                },
                new InstrumentType
                {
                    TypeName = "Digital Piano",
                    Description = "Đàn Piano điện",
                    IsActive = true,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                }
            );
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        // Ensure default brands exist
        if (!await dbContext.Brands.AnyAsync(cancellationToken))
        {
            dbContext.Brands.AddRange(
                new Brand
                {
                    BrandName = "Yamaha",
                    Description = "Thương hiệu Yamaha Nhật Bản",
                    IsActive = true,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                },
                new Brand
                {
                    BrandName = "Kawai",
                    Description = "Thương hiệu Kawai Nhật Bản",
                    IsActive = true,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                },
                new Brand
                {
                    BrandName = "Steinway & Sons",
                    Description = "Thương hiệu Steinway & Sons",
                    IsActive = true,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                }
            );
            await dbContext.SaveChangesAsync(cancellationToken);
        }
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
