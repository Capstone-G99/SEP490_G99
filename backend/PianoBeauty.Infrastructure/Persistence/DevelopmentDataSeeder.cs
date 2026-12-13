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
    public const string AdminPassword = "123";
    public const string StaffEmail = "staff@pianobeauty.local";
    public const string StaffPassword = "123";
    public const string ManagerEmail = "manager@pianobeauty.local";
    public const string ManagerPassword = "123";
    public const string TechnicianEmail = "technician@pianobeauty.local";
    public const string TechnicianPassword = "123";
    public const string SaleEmail = "sale@pianobeauty.local";
    public const string SalePassword = "123";

    private static readonly SeedRole[] Roles =
    [
        new("ADMIN", "Administrator", "Development administrator role"),
        new("BUSINESS_OWNER", "Owner", "Business owner and warehouse management"),
        new("WAREHOUSE_STAFF", "Warehouse Staff", "Development warehouse staff role"),
        new("REPAIR_TECHNICIAN", "Repair Technician", "Development repair technician role"),
        new("SALE_STAFF", "Sale Staff", "Sales staff creating order handovers")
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
        new(PermissionCodes.SparePartNoteManage, "Manage spare-part notes", "Create, update and delete Spare Part notes"),
        new(PermissionCodes.SalesContractRead, "Xem hợp đồng mua bán", "Xem danh sách và chi tiết Sales Contract"),
        new(PermissionCodes.SalesContractManage, "Quản lý hợp đồng mua bán", "Tạo, cập nhật và xóa Sales Contract"),
        new(PermissionCodes.InvoiceRead, "Read invoices", "View commercial invoices and exchange rates"),
        new(PermissionCodes.InvoiceManage, "Manage invoices", "Import, update and cancel commercial invoices"),
        new(PermissionCodes.ReportRead, "Read reports", "View report metrics and export loaded report data")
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
                PermissionCodes.SparePartNoteManage,
                PermissionCodes.SalesContractRead,
                PermissionCodes.SalesContractManage,
                PermissionCodes.InvoiceRead,
                PermissionCodes.InvoiceManage
            ],
            ["BUSINESS_OWNER"] =
            [
                PermissionCodes.ReportRead,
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
                PermissionCodes.PermissionManage,
                PermissionCodes.SalesContractRead,
                PermissionCodes.SalesContractManage,
                PermissionCodes.InvoiceRead,
                PermissionCodes.InvoiceManage
            ],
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

        await SeedWorkflowDemoDataAsync(dbContext, cancellationToken);
    }

    private static async Task SeedWorkflowDemoDataAsync(
        PianoBeautyDbContext dbContext,
        CancellationToken cancellationToken)
    {
        var now = DateTime.UtcNow;
        var admin = await dbContext.Users.SingleAsync(
            user => user.Email == AdminEmail,
            cancellationToken);

        // Remove the previous piano-only DEMO dataset and its seeded workflow rows.
        // Accessories and spare parts are intentionally preserved.
        var demoInstrumentIds = await dbContext.Instruments
            .Where(item => item.InventoryNumber.StartsWith("DEMO-"))
            .Select(item => item.InstrumentId)
            .ToListAsync(cancellationToken);
        if (demoInstrumentIds.Count > 0)
        {
            var demoOutboundItemIds = await dbContext.OutboundOrderItems
                .Where(item => demoInstrumentIds.Contains(item.InstrumentId))
                .Select(item => item.OutboundOrderItemId)
                .ToListAsync(cancellationToken);
            var demoRepairIds = await dbContext.RepairOrders
                .Where(item => demoInstrumentIds.Contains(item.InstrumentId))
                .Select(item => item.RepairOrderId)
                .ToListAsync(cancellationToken);
            var demoRepairDetailIds = await dbContext.RepairDetails
                .Where(item => demoRepairIds.Contains(item.RepairOrderId))
                .Select(item => item.RepairDetailId)
                .ToListAsync(cancellationToken);

            await dbContext.CustomerReturns
                .Where(item => demoOutboundItemIds.Contains(item.OutboundOrderItemId))
                .ExecuteDeleteAsync(cancellationToken);
            await dbContext.RepairParts
                .Where(item => demoRepairDetailIds.Contains(item.RepairDetailId))
                .ExecuteDeleteAsync(cancellationToken);
            await dbContext.RepairDetails
                .Where(item => demoRepairIds.Contains(item.RepairOrderId))
                .ExecuteDeleteAsync(cancellationToken);
            await dbContext.RepairOrders
                .Where(item => demoInstrumentIds.Contains(item.InstrumentId))
                .ExecuteDeleteAsync(cancellationToken);
            await dbContext.OutboundOrderItems
                .Where(item => demoInstrumentIds.Contains(item.InstrumentId))
                .ExecuteDeleteAsync(cancellationToken);
            await dbContext.InstrumentSellingPriceOverrides
                .Where(item => demoInstrumentIds.Contains(item.InstrumentId))
                .ExecuteDeleteAsync(cancellationToken);
            await dbContext.Instruments
                .Where(item => demoInstrumentIds.Contains(item.InstrumentId))
                .ExecuteDeleteAsync(cancellationToken);
        }
        await dbContext.OutboundOrders
            .Where(item => item.OrderCode.StartsWith("DEMO-"))
            .ExecuteDeleteAsync(cancellationToken);

        var legacyConditionIds = await dbContext.Instruments
            .Where(item => item.InventoryNumber.StartsWith("PB-YAMAHA-U3-"))
            .Select(item => item.InstrumentId)
            .ToListAsync(cancellationToken);
        if (legacyConditionIds.Count > 0)
        {
            await dbContext.InstrumentSellingPriceOverrides
                .Where(item => legacyConditionIds.Contains(item.InstrumentId))
                .ExecuteDeleteAsync(cancellationToken);
            await dbContext.Instruments
                .Where(item => legacyConditionIds.Contains(item.InstrumentId))
                .ExecuteDeleteAsync(cancellationToken);
        }

        var uprightType = await dbContext.InstrumentTypes
            .SingleAsync(type => type.TypeName == "Upright Piano", cancellationToken);
        var brands = await dbContext.Brands.ToListAsync(cancellationToken);

        async Task<Brand> GetOrCreateBrandAsync(string brandName)
        {
            var existing = brands.FirstOrDefault(item =>
                string.Equals(item.BrandName, brandName, StringComparison.OrdinalIgnoreCase));
            if (existing is not null)
                return existing;

            existing = new Brand
            {
                BrandName = brandName,
                Description = $"Thương hiệu piano {brandName}",
                IsActive = true,
                CreatedAt = now,
                UpdatedAt = now
            };
            dbContext.Brands.Add(existing);
            await dbContext.SaveChangesAsync(cancellationToken);
            brands.Add(existing);
            return existing;
        }

        async Task<InstrumentModel> GetOrCreateModelAsync(string brandName, string modelName, string description)
        {
            var brand = await GetOrCreateBrandAsync(brandName);
            var existing = await dbContext.InstrumentModels.SingleOrDefaultAsync(
                item => item.BrandId == brand.BrandId && item.ModelName == modelName,
                cancellationToken);
            if (existing is not null)
                return existing;

            existing = new InstrumentModel
            {
                BrandId = brand.BrandId,
                InstrumentTypeId = uprightType.InstrumentTypeId,
                ModelName = modelName,
                Description = description,
                IsActive = true,
                CreatedAt = now,
                UpdatedAt = now
            };
            dbContext.InstrumentModels.Add(existing);
            await dbContext.SaveChangesAsync(cancellationToken);
            return existing;
        }

        var oldU3Model = await dbContext.InstrumentModels.SingleOrDefaultAsync(
            item => item.ModelName == "U3 Standard", cancellationToken);
        if (oldU3Model is not null)
        {
            oldU3Model.ModelName = "U3";
            oldU3Model.InstrumentTypeId = uprightType.InstrumentTypeId;
            oldU3Model.Description = "Yamaha U3 Upright Piano";
            oldU3Model.UpdatedAt = now;
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        var pianoModels = new[]
        {
            await GetOrCreateModelAsync("Yamaha", "U3", "Yamaha U3 Upright Piano"),
            await GetOrCreateModelAsync("Yamaha", "U1", "Yamaha U1 Upright Piano"),
            await GetOrCreateModelAsync("Kawai", "K-300", "Kawai K-300 Upright Piano"),
            await GetOrCreateModelAsync("Kawai", "K-500", "Kawai K-500 Upright Piano"),
            await GetOrCreateModelAsync("Steinway & Sons", "K-132", "Steinway & Sons K-132 Upright Piano")
        };
        await dbContext.InstrumentModels
            .Where(item => item.ModelName == "Demo Workflow Piano"
                && !dbContext.Instruments.Any(instrument => instrument.ModelId == item.ModelId))
            .ExecuteDeleteAsync(cancellationToken);

        async Task<WarehouseLocation> GetOrCreateLocationAsync(
            string code,
            string name,
            string locationType = "INSTRUMENT",
            string zone = "Kho đàn Upright")
        {
            var location = await dbContext.WarehouseLocations.SingleOrDefaultAsync(
                item => item.LocationCode == code,
                cancellationToken);
            if (location is not null)
            {
                return location;
            }

            location = new WarehouseLocation
            {
                LocationCode = code,
                LocationName = name,
                LocationType = locationType,
                Zone = zone,
                IsActive = true
            };
            dbContext.WarehouseLocations.Add(location);
            await dbContext.SaveChangesAsync(cancellationToken);
            return location;
        }

        async Task<Instrument> GetOrCreateInstrumentAsync(
            string inventoryNumber,
            string serialNumber,
            string condition,
            string status,
            WarehouseLocation? location,
            decimal purchasePrice,
            InstrumentModel instrumentModel,
            int year,
            string origin)
        {
            var instrument = await dbContext.Instruments.SingleOrDefaultAsync(
                item => item.InventoryNumber == inventoryNumber,
                cancellationToken);
            if (instrument is not null)
            {
                instrument.InstrumentTypeId = instrumentModel.InstrumentTypeId;
                instrument.ModelId = instrumentModel.ModelId;
                instrument.SerialNumber = serialNumber;
                instrument.Year = year;
                instrument.Origin = origin;
                instrument.UpdatedAt = now;
                await dbContext.SaveChangesAsync(cancellationToken);
                return instrument;
            }

            instrument = new Instrument
            {
                InventoryNumber = inventoryNumber,
                InstrumentTypeId = instrumentModel.InstrumentTypeId,
                ModelId = instrumentModel.ModelId,
                SerialNumber = serialNumber,
                Year = year,
                Origin = origin,
                Condition = condition,
                PurchasePrice = purchasePrice,
                CurrentCostPrice = purchasePrice,
                CostBasisAdjustment = 0,
                ReceivedAt = now.AddMonths(-6),
                Status = status,
                LocationId = location?.LocationId,
                Notes = condition switch
                {
                    "New" => "Đàn mới nguyên trạng, đã kiểm tra trước khi nhập kho",
                    "Used" => "Đàn đã qua sử dụng, ngoại hình và bộ máy còn tốt",
                    "Repaired" => "Đàn đã bảo dưỡng, căn chỉnh và hoàn thiện sửa chữa",
                    _ => "Đàn hư hỏng nặng, chờ xử lý thanh lý"
                },
                CreatedAt = now,
                UpdatedAt = now
            };
            dbContext.Instruments.Add(instrument);
            await dbContext.SaveChangesAsync(cancellationToken);
            return instrument;
        }

        var conditionGroups = new[]
        {
            new { Code = "NEW", Condition = "New", Status = "Available", Count = 50, BasePrice = 78_000_000m, BaseSale = 98_000_000m, StartYear = 2022, YearSpan = 5, SerialOffset = 100_000, Zone = "Khu đàn mới" },
            new { Code = "USED", Condition = "Used", Status = "Available", Count = 50, BasePrice = 38_000_000m, BaseSale = 55_000_000m, StartYear = 2005, YearSpan = 18, SerialOffset = 200_000, Zone = "Khu đàn đã qua sử dụng" },
            new { Code = "REPAIRED", Condition = "Repaired", Status = "Repaired", Count = 50, BasePrice = 45_000_000m, BaseSale = 66_000_000m, StartYear = 1995, YearSpan = 26, SerialOffset = 300_000, Zone = "Khu đàn đã sửa chữa" },
            new { Code = "UNREPAIRABLE", Condition = "Unrepairable", Status = "PendingDisposal", Count = 20, BasePrice = 18_000_000m, BaseSale = 0m, StartYear = 1980, YearSpan = 31, SerialOffset = 400_000, Zone = "Khu chờ thanh lý" }
        };
        foreach (var group in conditionGroups)
        {
            for (var index = 1; index <= group.Count; index++)
            {
                var instrumentModel = pianoModels[(index - 1) % pianoModels.Length];
                var modelCode = instrumentModel.ModelName.Replace("-", string.Empty, StringComparison.Ordinal).ToUpperInvariant();
                var inventoryNumber = $"PB-{group.Code}-{index:000}";
                var productionYear = group.StartYear + index % group.YearSpan;
                var serialNumber = $"{modelCode}{productionYear:D4}{group.SerialOffset + index:000000}";
                var locationCode = $"INS-{group.Code[..Math.Min(group.Code.Length, 4)]}-{index:000}";
                var location = await GetOrCreateLocationAsync(
                    locationCode,
                    $"Vị trí {group.Zone.ToLowerInvariant()} {index:000}",
                    zone: group.Zone);
                var purchasePrice = group.BasePrice + (index % 10) * 1_250_000m;
                var instrument = await GetOrCreateInstrumentAsync(
                    inventoryNumber,
                    serialNumber,
                    group.Condition,
                    group.Status,
                    location,
                    purchasePrice,
                    instrumentModel,
                    productionYear,
                    "Japan");
                if (group.Condition != "Unrepairable"
                    && !await dbContext.InstrumentSellingPriceOverrides.AnyAsync(
                        price => price.InstrumentId == instrument.InstrumentId,
                        cancellationToken))
                {
                    dbContext.InstrumentSellingPriceOverrides.Add(new InstrumentSellingPriceOverride
                    {
                        InstrumentId = instrument.InstrumentId,
                        SellingPrice = group.BaseSale + (index % 10) * 1_500_000m,
                        ConfiguredBy = admin.UserId,
                        UpdatedAt = now
                    });
                }
            }
        }
        await dbContext.SaveChangesAsync(cancellationToken);

        await dbContext.WarehouseLocations
            .Where(item => item.LocationType == "INSTRUMENT"
                && item.LocationCode.StartsWith("DEMO-")
                && !dbContext.Instruments.Any(instrument => instrument.LocationId == item.LocationId))
            .ExecuteDeleteAsync(cancellationToken);

        var accessoryLocation = await GetOrCreateLocationAsync(
            "DEMO-ACC-01", "Kệ phụ kiện demo", "ACCESSORY", "Khu phụ kiện demo");
        var accessorySeeds = new[]
        {
            new { Code = "DEMO-ACC-BENCH", Name = "Ghế đàn piano tăng chỉnh", Category = "Ghế đàn", Brand = "Yamaha", Unit = "Cái", Stock = 12, Purchase = 1_200_000m, Sale = 1_850_000m },
            new { Code = "DEMO-ACC-COVER-U", Name = "Khăn phủ đàn Upright", Category = "Bảo quản", Brand = "PianoBeauty", Unit = "Cái", Stock = 20, Purchase = 350_000m, Sale = 650_000m },
            new { Code = "DEMO-ACC-COVER-G", Name = "Khăn phủ đàn Grand", Category = "Bảo quản", Brand = "PianoBeauty", Unit = "Cái", Stock = 8, Purchase = 700_000m, Sale = 1_200_000m },
            new { Code = "DEMO-ACC-METRONOME", Name = "Máy đập nhịp cơ", Category = "Luyện tập", Brand = "Nikko", Unit = "Cái", Stock = 15, Purchase = 650_000m, Sale = 1_050_000m },
            new { Code = "DEMO-ACC-HEATER", Name = "Ống sấy chống ẩm piano", Category = "Bảo quản", Brand = "Dampp-Chaser", Unit = "Cái", Stock = 18, Purchase = 450_000m, Sale = 850_000m },
            new { Code = "DEMO-ACC-CASTER", Name = "Chén kê chân đàn", Category = "Kê đàn", Brand = "PianoBeauty", Unit = "Bộ", Stock = 25, Purchase = 280_000m, Sale = 500_000m },
            new { Code = "DEMO-ACC-HEADPHONE", Name = "Tai nghe piano điện", Category = "Âm thanh", Brand = "Roland", Unit = "Cái", Stock = 10, Purchase = 900_000m, Sale = 1_450_000m },
            new { Code = "DEMO-ACC-PEDAL", Name = "Bộ pedal piano điện ba chân", Category = "Pedal", Brand = "Yamaha", Unit = "Bộ", Stock = 7, Purchase = 1_300_000m, Sale = 2_100_000m }
        };
        foreach (var seed in accessorySeeds)
        {
            if (await dbContext.Accessories.AnyAsync(item => item.AccessoryCode == seed.Code, cancellationToken))
                continue;
            dbContext.Accessories.Add(new Accessory
            {
                AccessoryCode = seed.Code,
                AccessoryName = seed.Name,
                Category = seed.Category,
                Brand = seed.Brand,
                Unit = seed.Unit,
                StockQuantity = seed.Stock,
                PurchasePrice = seed.Purchase,
                UnitPrice = seed.Sale,
                LocationId = accessoryLocation.LocationId,
                Notes = "Phụ kiện demo để kiểm thử xuất kho",
                CreatedAt = now,
                UpdatedAt = now
            });
        }
        await dbContext.SaveChangesAsync(cancellationToken);

        var sparePartLocation = await GetOrCreateLocationAsync(
            "DEMO-SP-01", "Kệ linh kiện demo", "SPARE_PART", "Khu linh kiện demo");
        var sparePartSeeds = new[]
        {
            new { Code = "DEMO-SP-STRING-BASS", Name = "Dây đàn bass piano", Category = "Dây đàn", Unit = "Sợi", Stock = 30, Min = 8, Cost = 420_000m },
            new { Code = "DEMO-SP-STRING-TREBLE", Name = "Dây đàn treble piano", Category = "Dây đàn", Unit = "Sợi", Stock = 60, Min = 15, Cost = 180_000m },
            new { Code = "DEMO-SP-HAMMER", Name = "Búa đàn piano", Category = "Bộ máy", Unit = "Cái", Stock = 88, Min = 20, Cost = 95_000m },
            new { Code = "DEMO-SP-KEY-WHITE", Name = "Phím trắng piano", Category = "Bàn phím", Unit = "Cái", Stock = 40, Min = 10, Cost = 140_000m },
            new { Code = "DEMO-SP-KEY-BLACK", Name = "Phím đen piano", Category = "Bàn phím", Unit = "Cái", Stock = 25, Min = 8, Cost = 125_000m },
            new { Code = "DEMO-SP-DAMPER", Name = "Nỉ chặn âm", Category = "Bộ máy", Unit = "Cái", Stock = 70, Min = 15, Cost = 55_000m },
            new { Code = "DEMO-SP-FELT", Name = "Nỉ búa đàn", Category = "Búa đàn", Unit = "Bộ", Stock = 12, Min = 5, Cost = 1_800_000m },
            new { Code = "DEMO-SP-PEDAL", Name = "Cụm pedal cơ piano", Category = "Pedal", Unit = "Bộ", Stock = 9, Min = 3, Cost = 2_400_000m },
            new { Code = "DEMO-SP-PIN", Name = "Chốt lên dây piano", Category = "Khung dây", Unit = "Cái", Stock = 120, Min = 30, Cost = 38_000m },
            new { Code = "DEMO-SP-ACTION-SPRING", Name = "Lò xo bộ máy piano", Category = "Bộ máy", Unit = "Cái", Stock = 100, Min = 25, Cost = 22_000m }
        };
        foreach (var seed in sparePartSeeds)
        {
            var part = await dbContext.SpareParts.SingleOrDefaultAsync(
                item => item.PartCode == seed.Code,
                cancellationToken);
            if (part is null)
            {
                part = new SparePart
                {
                    PartCode = seed.Code,
                    PartName = seed.Name,
                    Description = "Linh kiện thay thế demo để kiểm thử sửa chữa",
                    Category = seed.Category,
                    Unit = seed.Unit,
                    StockQuantity = seed.Stock,
                    MinStockThreshold = seed.Min,
                    UnitPrice = seed.Cost,
                    LocationId = sparePartLocation.LocationId,
                    CreatedAt = now,
                    UpdatedAt = now
                };
                dbContext.SpareParts.Add(part);
                await dbContext.SaveChangesAsync(cancellationToken);
            }

            if (!await dbContext.SparePartLots.AnyAsync(
                    lot => lot.SparePartId == part.SparePartId && lot.ContainerName == $"BOX-{seed.Code}",
                    cancellationToken))
            {
                dbContext.SparePartLots.Add(new SparePartLot
                {
                    SparePartId = part.SparePartId,
                    ContainerName = $"BOX-{seed.Code}",
                    UnitCost = seed.Cost,
                    ReceivedQuantity = seed.Stock,
                    RemainingQuantity = seed.Stock,
                    LocationId = sparePartLocation.LocationId,
                    ReceivedAt = now.AddDays(-30)
                });
            }
        }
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
