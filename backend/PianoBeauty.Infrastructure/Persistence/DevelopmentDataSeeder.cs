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
                PermissionCodes.RepairComplete,
                PermissionCodes.SparePartNoteManage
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

        var repairTechnicians = new (string Username, string Email, string FullName, string Phone)[]
        {
            ("technician", TechnicianEmail, "Nguyễn Văn Sửa (KTV Trưởng)", "0901234561"),
            ("tech.nam", "tech.nam@pianobeauty.local", "Trần Văn Nam (KTV Phím & Máy Cơ)", "0901234562"),
            ("tech.hung", "tech.hung@pianobeauty.local", "Lê Quang Hùng (KTV Lên Dây & Âm Thanh)", "0901234563"),
            ("tech.minh", "tech.minh@pianobeauty.local", "Phạm Hoàng Minh (KTV Vỏ Gỗ & Sơn Bóng)", "0901234564"),
            ("tech.duc", "tech.duc@pianobeauty.local", "Vũ Anh Đức (KTV Búa Đàn & Dây Kim Loại)", "0901234565")
        };

        foreach (var tech in repairTechnicians)
        {
            await CreateUserIfMissingAsync(
                dbContext,
                passwordHasher,
                username: tech.Username,
                email: tech.Email,
                password: TechnicianPassword,
                fullName: tech.FullName,
                roleId: roleEntities["REPAIR_TECHNICIAN"].RoleId,
                phone: tech.Phone,
                cancellationToken: cancellationToken);
        }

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

        var mainLocationA02 = await GetOrCreateWarehouseLocationAsync(
            dbContext, mainWarehouse.WarehouseId, "A-02",
            "Main warehouse - aisle A, shelf 02", cancellationToken);
        var mainLocationA03 = await GetOrCreateWarehouseLocationAsync(
            dbContext, mainWarehouse.WarehouseId, "A-03",
            "Main warehouse - aisle A, shelf 03", cancellationToken);
        var mainLocationB02 = await GetOrCreateWarehouseLocationAsync(
            dbContext, mainWarehouse.WarehouseId, "B-02",
            "Main warehouse - aisle B, shelf 02", cancellationToken);
        var mainLocationC01 = await GetOrCreateWarehouseLocationAsync(
            dbContext, mainWarehouse.WarehouseId, "C-01",
            "Main warehouse - quality-control area", cancellationToken);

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
            warehouseId: mainWarehouse.WarehouseId,
            locationId: mainLocationA01.LocationId,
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
            warehouseId: mainWarehouse.WarehouseId,
            locationId: mainLocationA01.LocationId,
            notes: "Instrument used to test status filtering",
            now,
            cancellationToken);

        // Populate every development storage location with multiple instruments.
        // Stable inventory/serial numbers make the seed idempotent.
        var locationInstrumentSeeds = new[]
        {
            new { Number = "INV-LOC-001", Serial = "YMH-U1-A01-01", Batch = firstBatch.BatchId, Type = upright.InstrumentTypeId, Model = yamahaU1.ModelId, Location = mainLocationA01.LocationId, Condition = "Used", Status = "Available", Color = "Polished Ebony", Size = "121 cm", Purchase = 69000000m, Cost = 73500000m },
            new { Number = "INV-LOC-002", Serial = "KAW-K3-A01-01", Batch = firstBatch.BatchId, Type = upright.InstrumentTypeId, Model = kawaiK300.ModelId, Location = mainLocationA01.LocationId, Condition = "New", Status = "Available", Color = "Satin Black", Size = "122 cm", Purchase = 81000000m, Cost = 85500000m },
            new { Number = "INV-LOC-003", Serial = "YMH-P2-B01-01", Batch = secondBatch.BatchId, Type = digital.InstrumentTypeId, Model = yamahaP225.ModelId, Location = mainLocationB01.LocationId, Condition = "New", Status = "Available", Color = "Black", Size = "132 cm", Purchase = 17800000m, Cost = 19300000m },
            new { Number = "INV-LOC-004", Serial = "KAW-ES-B01-01", Batch = secondBatch.BatchId, Type = digital.InstrumentTypeId, Model = kawaiEs120.ModelId, Location = mainLocationB01.LocationId, Condition = "Used", Status = "Reserved", Color = "White", Size = "130 cm", Purchase = 14200000m, Cost = 15800000m },
            new { Number = "INV-LOC-005", Serial = "YMH-U1-A02-01", Batch = firstBatch.BatchId, Type = upright.InstrumentTypeId, Model = yamahaU1.ModelId, Location = mainLocationA02.LocationId, Condition = "Used", Status = "Available", Color = "Walnut", Size = "121 cm", Purchase = 66000000m, Cost = 71000000m },
            new { Number = "INV-LOC-006", Serial = "KAW-K3-A02-01", Batch = firstBatch.BatchId, Type = upright.InstrumentTypeId, Model = kawaiK300.ModelId, Location = mainLocationA02.LocationId, Condition = "New", Status = "Available", Color = "Polished Ebony", Size = "122 cm", Purchase = 82000000m, Cost = 87000000m },
            new { Number = "INV-LOC-007", Serial = "YMH-P2-A03-01", Batch = secondBatch.BatchId, Type = digital.InstrumentTypeId, Model = yamahaP225.ModelId, Location = mainLocationA03.LocationId, Condition = "New", Status = "Available", Color = "White", Size = "132 cm", Purchase = 18000000m, Cost = 19600000m },
            new { Number = "INV-LOC-008", Serial = "KAW-ES-A03-01", Batch = secondBatch.BatchId, Type = digital.InstrumentTypeId, Model = kawaiEs120.ModelId, Location = mainLocationA03.LocationId, Condition = "New", Status = "Reserved", Color = "Black", Size = "130 cm", Purchase = 16100000m, Cost = 17600000m },
            new { Number = "INV-LOC-009", Serial = "YMH-U1-B02-01", Batch = firstBatch.BatchId, Type = upright.InstrumentTypeId, Model = yamahaU1.ModelId, Location = mainLocationB02.LocationId, Condition = "New", Status = "Available", Color = "Polished Ebony", Size = "121 cm", Purchase = 87000000m, Cost = 92500000m },
            new { Number = "INV-LOC-010", Serial = "KAW-K3-B02-01", Batch = firstBatch.BatchId, Type = upright.InstrumentTypeId, Model = kawaiK300.ModelId, Location = mainLocationB02.LocationId, Condition = "Used", Status = "Available", Color = "Mahogany", Size = "122 cm", Purchase = 62000000m, Cost = 67500000m },
            new { Number = "INV-LOC-011", Serial = "YMH-P2-C01-01", Batch = secondBatch.BatchId, Type = digital.InstrumentTypeId, Model = yamahaP225.ModelId, Location = mainLocationC01.LocationId, Condition = "Used", Status = "Out-for-repair", Color = "Black", Size = "132 cm", Purchase = 13500000m, Cost = 15100000m },
            new { Number = "INV-LOC-012", Serial = "KAW-ES-C01-01", Batch = secondBatch.BatchId, Type = digital.InstrumentTypeId, Model = kawaiEs120.ModelId, Location = mainLocationC01.LocationId, Condition = "Used", Status = "Out-for-repair", Color = "White", Size = "130 cm", Purchase = 12800000m, Cost = 14600000m }
        };

        foreach (var seed in locationInstrumentSeeds)
        {
            await GetOrCreateInstrumentAsync(
                dbContext, seed.Number, seed.Batch, seed.Type, seed.Model, seed.Serial,
                seed.Color, seed.Size, seed.Condition, seed.Purchase, seed.Cost,
                seed.Status, mainWarehouse.WarehouseId, seed.Location,
                "Development instrument assigned to a warehouse location", now,
                cancellationToken);
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        await SeedOutboundInventoryDataAsync(
            dbContext,
            firstBatch.BatchId,
            secondBatch.BatchId,
            upright.InstrumentTypeId,
            digital.InstrumentTypeId,
            yamahaU1.ModelId,
            kawaiK300.ModelId,
            yamahaP225.ModelId,
            kawaiEs120.ModelId,
            mainWarehouse.WarehouseId,
            mainLocationA01.LocationId,
            mainLocationB01.LocationId,
            cancellationToken);
    }

    /// <summary>
    /// Creates deterministic completed outbound rows for the development order
    /// management grid. The issued instruments no longer have a current stock
    /// location, while the immutable transaction retains their historical origin.
    /// </summary>
    private static async Task SeedOutboundInventoryDataAsync(
        PianoBeautyDbContext dbContext,
        long firstBatchId,
        long secondBatchId,
        long uprightTypeId,
        long digitalTypeId,
        long yamahaU1ModelId,
        long kawaiK300ModelId,
        long yamahaP225ModelId,
        long kawaiEs120ModelId,
        long warehouseId,
        long locationA01Id,
        long locationB01Id,
        CancellationToken cancellationToken)
    {
        var admin = await dbContext.Users
            .SingleOrDefaultAsync(user => user.Email == AdminEmail, cancellationToken);
        var manager = await dbContext.Users
            .SingleOrDefaultAsync(user => user.Email == ManagerEmail, cancellationToken);
        var staff = await dbContext.Users
            .SingleOrDefaultAsync(user => user.Email == StaffEmail, cancellationToken);

        if (admin is null || manager is null || staff is null)
        {
            return;
        }

        var seeds = new[]
        {
            new OutboundSeed(
                "INV-OUT-001", "YAMAHA-OUT-001", firstBatchId, uprightTypeId, yamahaU1ModelId,
                "Polished Ebony", "121 cm", "Used", 72000000m, 78500000m,
                "PXK-2026-0001", new DateTime(2026, 9, 28, 9, 15, 0, DateTimeKind.Utc),
                manager.UserId, locationA01Id, "Bàn giao đàn trưng bày cho chi nhánh Quận 1."),
            new OutboundSeed(
                "INV-OUT-002", "KAWAI-OUT-001", firstBatchId, uprightTypeId, kawaiK300ModelId,
                "Satin Mahogany", "122 cm", "Used", 61000000m, 65500000m,
                "PXK-2026-0002", new DateTime(2026, 10, 1, 14, 30, 0, DateTimeKind.Utc),
                staff.UserId, locationB01Id, "Xuất kho theo biên bản bàn giao nội bộ."),
            new OutboundSeed(
                "INV-OUT-003", "YAMAHA-OUT-002", secondBatchId, digitalTypeId, yamahaP225ModelId,
                "Black", "132 cm", "New", 17500000m, 19000000m,
                "PXK-2026-0003", new DateTime(2026, 10, 3, 10, 0, 0, DateTimeKind.Utc),
                admin.UserId, locationA01Id, "Xuất đàn cho chương trình biểu diễn cuối tuần."),
            new OutboundSeed(
                "INV-OUT-004", "KAWAI-OUT-002", secondBatchId, digitalTypeId, kawaiEs120ModelId,
                "White", "130 cm", "New", 15500000m, 17000000m,
                "PXK-2026-0004", new DateTime(2026, 10, 5, 8, 45, 0, DateTimeKind.Utc),
                manager.UserId, locationB01Id, "Đã kiểm tra phụ kiện trước khi xuất kho."),
            new OutboundSeed(
                "INV-OUT-005", "YAMAHA-OUT-003", firstBatchId, uprightTypeId, yamahaU1ModelId,
                "Polished Ebony", "121 cm", "New", 86000000m, 91500000m,
                "PXK-2026-0005", new DateTime(2026, 10, 7, 16, 20, 0, DateTimeKind.Utc),
                staff.UserId, locationA01Id, "Bàn giao nguyên trạng, đủ ghế và khăn phủ đàn."),
            new OutboundSeed(
                "INV-OUT-006", "KAWAI-OUT-003", firstBatchId, uprightTypeId, kawaiK300ModelId,
                "Polished Ebony", "122 cm", "Used", 63500000m, 68000000m,
                "PXK-2026-0006", new DateTime(2026, 10, 8, 9, 15, 0, DateTimeKind.Utc),
                manager.UserId, locationB01Id, "Xuất sau khi hoàn tất kiểm tra chất lượng."),
            new OutboundSeed(
                "INV-OUT-007", "YAMAHA-OUT-004", secondBatchId, digitalTypeId, yamahaP225ModelId,
                "Black", "132 cm", "New", 18200000m, 19800000m,
                "PXK-2026-0007", new DateTime(2026, 10, 9, 14, 30, 0, DateTimeKind.Utc),
                admin.UserId, locationA01Id, "Phiếu xuất đã được quản lý kho xác nhận."),
            new OutboundSeed(
                "INV-OUT-008", "KAWAI-OUT-004", secondBatchId, digitalTypeId, kawaiEs120ModelId,
                "White", "130 cm", "New", 16200000m, 17600000m,
                "PXK-2026-0008", new DateTime(2026, 10, 10, 8, 45, 0, DateTimeKind.Utc),
                staff.UserId, locationB01Id, "Bàn giao đầy đủ nguồn điện, pedal và hướng dẫn sử dụng.")
        };

        var instrumentsByReference = new Dictionary<string, Instrument>();
        foreach (var seed in seeds)
        {
            var receivedAt = seed.IssuedAt.AddDays(-30);
            var instrument = await GetOrCreateInstrumentAsync(
                dbContext,
                seed.InventoryNumber,
                seed.BatchId,
                seed.InstrumentTypeId,
                seed.ModelId,
                seed.SerialNumber,
                seed.Color,
                seed.Size,
                seed.Condition,
                seed.PurchasePrice,
                seed.CurrentCostPrice,
                "Sold",
                warehouseId: null,
                locationId: null,
                notes: "Development instrument for outbound order list",
                now: receivedAt,
                cancellationToken: cancellationToken);

            instrumentsByReference[seed.ReferenceDocument] = instrument;
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        foreach (var seed in seeds)
        {
            var exists = await dbContext.InventoryTransactions.AnyAsync(
                transaction => transaction.TransactionType == "Outbound"
                    && transaction.ReferenceType == seed.ReferenceDocument,
                cancellationToken);

            if (exists)
            {
                continue;
            }

            var instrument = instrumentsByReference[seed.ReferenceDocument];
            instrument.Status = "Sold";
            instrument.WarehouseId = null;
            instrument.LocationId = null;
            instrument.UpdatedAt = seed.IssuedAt;

            await dbContext.InventoryTransactions.AddAsync(new InventoryTransaction
            {
                InstrumentId = instrument.InstrumentId,
                TransactionType = "Outbound",
                FromWarehouseId = warehouseId,
                FromLocationId = seed.FromLocationId,
                ToWarehouseId = null,
                ToLocationId = null,
                ReferenceType = seed.ReferenceDocument,
                ReferenceId = null,
                PerformedBy = seed.PerformedBy,
                TransactionDate = seed.IssuedAt,
                Notes = seed.Notes
            }, cancellationToken);
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        // Backfill the order headers used by the outbound-order management grid.
        // Existing transaction seeds are reused, making this safe to run repeatedly.
        foreach (var seed in seeds)
        {
            var transaction = await dbContext.InventoryTransactions.SingleAsync(
                item => item.TransactionType == "Outbound"
                    && item.ReferenceType == seed.ReferenceDocument,
                cancellationToken);
            var order = await dbContext.OutboundOrders.Include(item => item.Items)
                .SingleOrDefaultAsync(item => item.OrderCode == seed.ReferenceDocument, cancellationToken);

            if (order is null)
            {
                order = new OutboundOrder
                {
                    OrderCode = seed.ReferenceDocument,
                    OutboundDate = seed.IssuedAt,
                    Status = "Completed",
                    Remarks = seed.Notes,
                    CreatedBy = seed.PerformedBy,
                    CreatedAt = seed.IssuedAt.AddHours(-2),
                    UpdatedAt = seed.IssuedAt
                };
                await dbContext.OutboundOrders.AddAsync(order, cancellationToken);
                await dbContext.SaveChangesAsync(cancellationToken);
            }

            var seededInstrument = instrumentsByReference[seed.ReferenceDocument];
            if (!order.Items.Any(item => item.InstrumentId == seededInstrument.InstrumentId))
            {
                order.Items.Add(new OutboundOrderItem
                {
                    InstrumentId = seededInstrument.InstrumentId,
                    FromWarehouseId = warehouseId,
                    FromLocationId = seed.FromLocationId,
                    InventoryTransactionId = transaction.InventoryTransactionId
                });
            }
        }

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

    private static async Task<Instrument> GetOrCreateInstrumentAsync(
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
        long? warehouseId,
        long? locationId,
        string notes,
        DateTime now,
        CancellationToken cancellationToken)
    {
        var instrument = await dbContext.Instruments
            .SingleOrDefaultAsync(item => item.InventoryNumber == inventoryNumber, cancellationToken);

        if (instrument is not null)
        {
            return instrument;
        }

        instrument = new Instrument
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
        };

        await dbContext.Instruments.AddAsync(instrument, cancellationToken);
        return instrument;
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
        CancellationToken cancellationToken = default,
        string? phone = null)
    {
        var existing = await dbContext.Users
            .FirstOrDefaultAsync(item => item.Email == email || item.Username == username, cancellationToken);

        if (existing is not null)
        {
            var modified = false;
            if (existing.RoleId != roleId)
            {
                existing.RoleId = roleId;
                modified = true;
            }
            if (!string.IsNullOrWhiteSpace(fullName) && existing.FullName != fullName)
            {
                existing.FullName = fullName;
                modified = true;
            }
            if (!string.IsNullOrWhiteSpace(phone) && existing.Phone != phone)
            {
                existing.Phone = phone;
                modified = true;
            }
            if (!existing.IsActive)
            {
                existing.IsActive = true;
                modified = true;
            }
            if (modified)
            {
                existing.UpdatedAt = DateTime.UtcNow;
            }
            return;
        }

        var now = DateTime.UtcNow;
        await dbContext.Users.AddAsync(new User
        {
            Username = username,
            Email = email,
            PasswordHash = passwordHasher.Hash(password),
            FullName = fullName,
            Phone = phone,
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

    private sealed record OutboundSeed(
        string InventoryNumber,
        string SerialNumber,
        long BatchId,
        long InstrumentTypeId,
        long ModelId,
        string Color,
        string Size,
        string Condition,
        decimal PurchasePrice,
        decimal CurrentCostPrice,
        string ReferenceDocument,
        DateTime IssuedAt,
        long PerformedBy,
        long FromLocationId,
        string Notes);
}
