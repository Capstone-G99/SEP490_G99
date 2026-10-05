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
        new(PermissionCodes.InventoryWrite, "Write inventory", "Create, update and delete inventory records"),
        new(PermissionCodes.InventoryAdjustApprove, "Approve stock adjustments", "Approve or reject one-off stock adjustments (UC-66, UC-67)"),
        new(PermissionCodes.InspectionRead, "Read inspections", "View inspection records and inspection items"),
        new(PermissionCodes.InspectionWrite, "Write inspections", "Create and update inspection records and items"),
        new(PermissionCodes.RepairRead, "Read repairs", "View repair orders and repair details"),
        new(PermissionCodes.RepairWrite, "Write repairs", "Create and update repair orders and repair details"),
        new(PermissionCodes.RepairComplete, "Complete repairs", "Complete repair orders and recalculate instrument cost"),
        new(PermissionCodes.UserManage, "Manage users", "Create, update, deactivate and assign roles to users"),
        new(PermissionCodes.RoleManage, "Manage roles", "Create, update and delete roles and their permissions"),
        new(PermissionCodes.PermissionManage, "Manage permissions", "Create, update and delete permissions")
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
                PermissionCodes.PermissionManage
            ],
            ["BUSINESS_OWNER"] =
            [
                PermissionCodes.MasterDataRead,
                PermissionCodes.InventoryRead,
                PermissionCodes.InspectionRead,
                PermissionCodes.RepairRead
            ],
            ["WAREHOUSE_MANAGER"] =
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
                PermissionCodes.RepairComplete
            ],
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

        await SeedMasterAndInventoryDataAsync(dbContext, cancellationToken);
        await SeedInspectionDataAsync(dbContext, cancellationToken);
    }

    private static async Task SeedInspectionDataAsync(
        PianoBeautyDbContext dbContext,
        CancellationToken cancellationToken)
    {
        var instrument = await dbContext.Instruments
            .SingleOrDefaultAsync(item => item.InventoryNumber == "INV-DEMO-001", cancellationToken);
        var inspector = await dbContext.Users
            .SingleOrDefaultAsync(item => item.Email == TechnicianEmail, cancellationToken);

        if (instrument is null || inspector is null)
        {
            return;
        }

        const string firstSeedMarker = "KAN28-DEMO-001";
        var inspection = await dbContext.Inspections
            .SingleOrDefaultAsync(item => item.Notes == firstSeedMarker, cancellationToken);

        if (inspection is null)
        {
            inspection = new Inspection
            {
                InstrumentId = instrument.InstrumentId,
                InspectorId = inspector.UserId,
                InspectionType = "INITIAL",
                Result = "PASSED",
                InspectionDate = new DateTime(2026, 9, 20),
                Notes = firstSeedMarker,
                CreatedAt = DateTime.UtcNow
            };

            await dbContext.Inspections.AddAsync(inspection, cancellationToken);
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        var seedItems = new[]
        {
            new { Criterion = "Keyboard", Result = "PASSED", Notes = "Keys operate normally" },
            new { Criterion = "Exterior", Result = "PASSED", Notes = "No significant damage" },
            new { Criterion = "Pedal", Result = "PASSED", Notes = "Pedals operate normally" }
        };

        foreach (var seedItem in seedItems)
        {
            var exists = await dbContext.InspectionItems.AnyAsync(
                item => item.InspectionId == inspection.InspectionId
                    && item.Criterion == seedItem.Criterion,
                cancellationToken);

            if (!exists)
            {
                await dbContext.InspectionItems.AddAsync(new InspectionItem
                {
                    InspectionId = inspection.InspectionId,
                    Criterion = seedItem.Criterion,
                    Result = seedItem.Result,
                    Notes = seedItem.Notes
                }, cancellationToken);
            }
        }

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    private static async Task SeedMasterAndInventoryDataAsync(
        PianoBeautyDbContext dbContext,
        CancellationToken cancellationToken)
    {
        var now = DateTime.UtcNow;

        var yamaha = await GetOrCreateBrandAsync(
            dbContext,
            code: "YAMAHA-DEMO",
            name: "Yamaha",
            description: "Development brand for authorization and inventory tests",
            now,
            cancellationToken);

        var kawai = await GetOrCreateBrandAsync(
            dbContext,
            code: "KAWAI-DEMO",
            name: "Kawai",
            description: "Development brand for authorization and inventory tests",
            now,
            cancellationToken);

        var upright = await GetOrCreateInstrumentTypeAsync(
            dbContext,
            code: "UPRIGHT-DEMO",
            name: "Upright Piano",
            description: "Development instrument type",
            now,
            cancellationToken);

        var digital = await GetOrCreateInstrumentTypeAsync(
            dbContext,
            code: "DIGITAL-DEMO",
            name: "Digital Piano",
            description: "Development instrument type",
            now,
            cancellationToken);

        var supplierOne = await GetOrCreateSupplierAsync(
            dbContext,
            code: "SUP-DEMO-001",
            name: "Ho Chi Minh Piano Supply",
            phone: "0900000001",
            email: "supply1@pianobeauty.local",
            address: "District 1, Ho Chi Minh City",
            now,
            cancellationToken);

        var supplierTwo = await GetOrCreateSupplierAsync(
            dbContext,
            code: "SUP-DEMO-002",
            name: "Hanoi Music Equipment",
            phone: "0900000002",
            email: "supply2@pianobeauty.local",
            address: "Cau Giay, Hanoi",
            now,
            cancellationToken);

        var mainWarehouse = await GetOrCreateWarehouseAsync(
            dbContext,
            code: "WH-DEMO-01",
            name: "Main Piano Warehouse",
            address: "Thu Duc City, Ho Chi Minh City",
            now,
            cancellationToken);

        var serviceWarehouse = await GetOrCreateWarehouseAsync(
            dbContext,
            code: "WH-DEMO-02",
            name: "Service Warehouse",
            address: "Thanh Xuan, Hanoi",
            now,
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);

        var yamahaU1 = await GetOrCreateInstrumentModelAsync(
            dbContext,
            brandId: yamaha.BrandId,
            instrumentTypeId: upright.InstrumentTypeId,
            name: "U1",
            description: "Development model",
            now,
            cancellationToken);

        var kawaiK300 = await GetOrCreateInstrumentModelAsync(
            dbContext,
            brandId: kawai.BrandId,
            instrumentTypeId: upright.InstrumentTypeId,
            name: "K-300",
            description: "Development model",
            now,
            cancellationToken);

        var yamahaP225 = await GetOrCreateInstrumentModelAsync(
            dbContext,
            brandId: yamaha.BrandId,
            instrumentTypeId: digital.InstrumentTypeId,
            name: "P-225",
            description: "Development model",
            now,
            cancellationToken);

        var kawaiEs120 = await GetOrCreateInstrumentModelAsync(
            dbContext,
            brandId: kawai.BrandId,
            instrumentTypeId: digital.InstrumentTypeId,
            name: "ES120",
            description: "Development model",
            now,
            cancellationToken);

        var mainLocationA01 = await GetOrCreateWarehouseLocationAsync(
            dbContext,
            warehouseId: mainWarehouse.WarehouseId,
            code: "A-01",
            name: "Main warehouse - aisle A, shelf 01",
            cancellationToken);

        var mainLocationB01 = await GetOrCreateWarehouseLocationAsync(
            dbContext,
            warehouseId: mainWarehouse.WarehouseId,
            code: "B-01",
            name: "Main warehouse - aisle B, shelf 01",
            cancellationToken);

        var serviceLocationA01 = await GetOrCreateWarehouseLocationAsync(
            dbContext,
            warehouseId: serviceWarehouse.WarehouseId,
            code: "A-01",
            name: "Service warehouse - aisle A, shelf 01",
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);

        var firstBatch = await GetOrCreateBatchAsync(
            dbContext,
            code: "BATCH-DEMO-001",
            source: "Initial development import",
            supplierId: supplierOne.SupplierId,
            receivedDate: new DateTime(2026, 9, 1),
            notes: "Seed batch for KAN-26 authorization tests",
            now,
            cancellationToken);

        var secondBatch = await GetOrCreateBatchAsync(
            dbContext,
            code: "BATCH-DEMO-002",
            source: "Development supplier shipment",
            supplierId: supplierTwo.SupplierId,
            receivedDate: new DateTime(2026, 9, 15),
            notes: "Seed batch for KAN-26 authorization tests",
            now,
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);

        await GetOrCreateInstrumentAsync(
            dbContext,
            inventoryNumber: "INV-DEMO-001",
            batchId: firstBatch.BatchId,
            instrumentTypeId: upright.InstrumentTypeId,
            modelId: yamahaU1.ModelId,
            serialNumber: "YAMAHA-DEMO-001",
            color: "Polished Ebony",
            size: "121 cm",
            condition: "New",
            purchasePrice: 85000000m,
            currentCostPrice: 90000000m,
            status: "Available",
            warehouseId: mainWarehouse.WarehouseId,
            locationId: mainLocationA01.LocationId,
            notes: "Seed instrument for read/write authorization tests",
            now,
            cancellationToken);

        await GetOrCreateInstrumentAsync(
            dbContext,
            inventoryNumber: "INV-DEMO-002",
            batchId: firstBatch.BatchId,
            instrumentTypeId: upright.InstrumentTypeId,
            modelId: kawaiK300.ModelId,
            serialNumber: "KAWAI-DEMO-001",
            color: "Satin Mahogany",
            size: "122 cm",
            condition: "Used",
            purchasePrice: 65000000m,
            currentCostPrice: 62000000m,
            status: "Reserved",
            warehouseId: mainWarehouse.WarehouseId,
            locationId: mainLocationB01.LocationId,
            notes: "Reserved seed instrument",
            now,
            cancellationToken);

        await GetOrCreateInstrumentAsync(
            dbContext,
            inventoryNumber: "INV-DEMO-003",
            batchId: secondBatch.BatchId,
            instrumentTypeId: digital.InstrumentTypeId,
            modelId: yamahaP225.ModelId,
            serialNumber: "YAMAHA-DEMO-002",
            color: "Black",
            size: "132 cm",
            condition: "New",
            purchasePrice: 18000000m,
            currentCostPrice: 19500000m,
            status: "Available",
            warehouseId: serviceWarehouse.WarehouseId,
            locationId: serviceLocationA01.LocationId,
            notes: "Digital piano seed instrument",
            now,
            cancellationToken);

        await GetOrCreateInstrumentAsync(
            dbContext,
            inventoryNumber: "INV-DEMO-004",
            batchId: secondBatch.BatchId,
            instrumentTypeId: digital.InstrumentTypeId,
            modelId: kawaiEs120.ModelId,
            serialNumber: "KAWAI-DEMO-002",
            color: "White",
            size: "130 cm",
            condition: "New",
            purchasePrice: 16000000m,
            currentCostPrice: 17500000m,
            status: "Out-for-repair",
            warehouseId: serviceWarehouse.WarehouseId,
            locationId: serviceLocationA01.LocationId,
            notes: "Instrument used to test status filtering",
            now,
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    private static async Task<Brand> GetOrCreateBrandAsync(
        PianoBeautyDbContext dbContext,
        string code,
        string name,
        string description,
        DateTime now,
        CancellationToken cancellationToken)
    {
        var brand = await dbContext.Brands
            .SingleOrDefaultAsync(item => item.BrandCode == code, cancellationToken);

        if (brand is not null)
        {
            return brand;
        }

        brand = new Brand
        {
            BrandCode = code,
            BrandName = name,
            Description = description,
            IsActive = true,
            CreatedAt = now,
            UpdatedAt = now
        };

        await dbContext.Brands.AddAsync(brand, cancellationToken);
        return brand;
    }

    private static async Task<InstrumentType> GetOrCreateInstrumentTypeAsync(
        PianoBeautyDbContext dbContext,
        string code,
        string name,
        string description,
        DateTime now,
        CancellationToken cancellationToken)
    {
        var instrumentType = await dbContext.InstrumentTypes
            .SingleOrDefaultAsync(item => item.TypeCode == code, cancellationToken);

        if (instrumentType is not null)
        {
            return instrumentType;
        }

        instrumentType = new InstrumentType
        {
            TypeCode = code,
            TypeName = name,
            Description = description,
            IsActive = true,
            CreatedAt = now,
            UpdatedAt = now
        };

        await dbContext.InstrumentTypes.AddAsync(instrumentType, cancellationToken);
        return instrumentType;
    }

    private static async Task<Supplier> GetOrCreateSupplierAsync(
        PianoBeautyDbContext dbContext,
        string code,
        string name,
        string phone,
        string email,
        string address,
        DateTime now,
        CancellationToken cancellationToken)
    {
        var supplier = await dbContext.Suppliers
            .SingleOrDefaultAsync(item => item.SupplierCode == code, cancellationToken);

        if (supplier is not null)
        {
            return supplier;
        }

        supplier = new Supplier
        {
            SupplierCode = code,
            SupplierName = name,
            Phone = phone,
            Email = email,
            Address = address,
            Status = "Active",
            CreatedAt = now,
            UpdatedAt = now
        };

        await dbContext.Suppliers.AddAsync(supplier, cancellationToken);
        return supplier;
    }

    private static async Task<Warehouse> GetOrCreateWarehouseAsync(
        PianoBeautyDbContext dbContext,
        string code,
        string name,
        string address,
        DateTime now,
        CancellationToken cancellationToken)
    {
        var warehouse = await dbContext.Warehouses
            .SingleOrDefaultAsync(item => item.WarehouseCode == code, cancellationToken);

        if (warehouse is not null)
        {
            return warehouse;
        }

        warehouse = new Warehouse
        {
            WarehouseCode = code,
            WarehouseName = name,
            Address = address,
            Status = "Active",
            CreatedAt = now,
            UpdatedAt = now
        };

        await dbContext.Warehouses.AddAsync(warehouse, cancellationToken);
        return warehouse;
    }

    private static async Task<InstrumentModel> GetOrCreateInstrumentModelAsync(
        PianoBeautyDbContext dbContext,
        long brandId,
        long instrumentTypeId,
        string name,
        string description,
        DateTime now,
        CancellationToken cancellationToken)
    {
        var model = await dbContext.InstrumentModels
            .SingleOrDefaultAsync(
                item => item.BrandId == brandId && item.ModelName == name,
                cancellationToken);

        if (model is not null)
        {
            return model;
        }

        model = new InstrumentModel
        {
            BrandId = brandId,
            InstrumentTypeId = instrumentTypeId,
            ModelName = name,
            Description = description,
            IsActive = true,
            CreatedAt = now,
            UpdatedAt = now
        };

        await dbContext.InstrumentModels.AddAsync(model, cancellationToken);
        return model;
    }

    private static async Task<WarehouseLocation> GetOrCreateWarehouseLocationAsync(
        PianoBeautyDbContext dbContext,
        long warehouseId,
        string code,
        string name,
        CancellationToken cancellationToken)
    {
        var location = await dbContext.WarehouseLocations
            .SingleOrDefaultAsync(
                item => item.WarehouseId == warehouseId && item.LocationCode == code,
                cancellationToken);

        if (location is not null)
        {
            return location;
        }

        location = new WarehouseLocation
        {
            WarehouseId = warehouseId,
            LocationCode = code,
            LocationName = name,
            Description = "Development location for authorization and inventory tests",
            IsActive = true
        };

        await dbContext.WarehouseLocations.AddAsync(location, cancellationToken);
        return location;
    }

    private static async Task<Batch> GetOrCreateBatchAsync(
        PianoBeautyDbContext dbContext,
        string code,
        string source,
        long supplierId,
        DateTime receivedDate,
        string notes,
        DateTime now,
        CancellationToken cancellationToken)
    {
        var batch = await dbContext.Batches
            .SingleOrDefaultAsync(item => item.BatchCode == code, cancellationToken);

        if (batch is not null)
        {
            return batch;
        }

        batch = new Batch
        {
            BatchCode = code,
            Source = source,
            SupplierId = supplierId,
            ReceivedDate = receivedDate,
            Notes = notes,
            CreatedAt = now,
            UpdatedAt = now
        };

        await dbContext.Batches.AddAsync(batch, cancellationToken);
        return batch;
    }

    private static async Task GetOrCreateInstrumentAsync(
        PianoBeautyDbContext dbContext,
        string inventoryNumber,
        long batchId,
        long instrumentTypeId,
        long modelId,
        string serialNumber,
        string color,
        string size,
        string condition,
        decimal purchasePrice,
        decimal currentCostPrice,
        string status,
        long warehouseId,
        long locationId,
        string notes,
        DateTime now,
        CancellationToken cancellationToken)
    {
        var exists = await dbContext.Instruments
            .AnyAsync(item => item.InventoryNumber == inventoryNumber, cancellationToken);

        if (exists)
        {
            return;
        }

        await dbContext.Instruments.AddAsync(new Instrument
        {
            InventoryNumber = inventoryNumber,
            BatchId = batchId,
            InstrumentTypeId = instrumentTypeId,
            ModelId = modelId,
            SerialNumber = serialNumber,
            Color = color,
            Size = size,
            Condition = condition,
            PurchasePrice = purchasePrice,
            CurrentCostPrice = currentCostPrice,
            Status = status,
            WarehouseId = warehouseId,
            LocationId = locationId,
            Notes = notes,
            CreatedAt = now,
            UpdatedAt = now
        }, cancellationToken);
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
