using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using MySqlConnector;
using PianoBeauty.API.Controllers;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.Infrastructure.Persistence.Repositories;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Application.Features.Receiving.DTOs;

namespace PianoBeauty.API.IntegrationTests;

// Functional tests use isolated InMemory databases. They verify business rules;
// they do not verify SQL migrations, transactions or database concurrency.
public partial class BusinessOperationsTests : IAsyncLifetime
{
    private string? relationalConnection;
    private string? databaseName;
    public async Task InitializeAsync()
    {
        var configured = Environment.GetEnvironmentVariable("PMIMS_BUSINESS_TEST_CONNECTION");
        if (string.IsNullOrWhiteSpace(configured))
            return;
        var connection = new MySqlConnectionStringBuilder(configured) { Database = "", SslMode = MySqlSslMode.None };
        if (connection.Server is not ("localhost" or "127.0.0.1"))
            throw new InvalidOperationException("Business test databases may only be created on localhost.");
        databaseName = "pb_business_test_" + Guid.NewGuid().ToString("N");
        await using var server = new MySqlConnection(connection.ConnectionString);
        await server.OpenAsync();
        await using var create = new MySqlCommand($"CREATE DATABASE `{databaseName}` CHARACTER SET utf8mb4", server);
        await create.ExecuteNonQueryAsync();
        connection.Database = databaseName;
        relationalConnection = connection.ConnectionString;
        await using var db = Database();
        await db.Database.MigrateAsync();
    }
    public async Task DisposeAsync()
    {
        if (relationalConnection == null || databaseName == null)
            return;
        if (!System.Text.RegularExpressions.Regex.IsMatch(databaseName, "^pb_business_test_[a-f0-9]{32}$"))
            throw new InvalidOperationException("Unexpected test database name.");
        var connection = new MySqlConnectionStringBuilder(relationalConnection) { Database = "" };
        await using var server = new MySqlConnection(connection.ConnectionString);
        await server.OpenAsync();
        await using var drop = new MySqlCommand($"DROP DATABASE `{databaseName}`", server);
        await drop.ExecuteNonQueryAsync();
    }
    private sealed class Actor(long id) : ICurrentUserService
    {
        public long? UserId => id; public bool IsAuthenticated => true;
    }
    private PianoBeautyDbContext Database()
    {
        var options = new DbContextOptionsBuilder<PianoBeautyDbContext>();
        if (relationalConnection != null)
            options.UseMySql(
                relationalConnection,
                new MySqlServerVersion(new Version(8, 0, 0)),
                mysql => mysql.EnableRetryOnFailure());
        else
            options.UseInMemoryDatabase(Guid.NewGuid().ToString()).ConfigureWarnings(w => w.Ignore(InMemoryEventId.TransactionIgnoredWarning));
        return new(options.Options);
    }
    private static T As<T>(T controller, string role) where T : ControllerBase
    {
        controller.ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.Role, role)], "test")) } };
        return controller;
    }
    private static Task<int> Save(PianoBeautyDbContext db)
    {
        foreach (var entry in db.ChangeTracker.Entries().Where(e => e.State == EntityState.Added))
            foreach (var property in entry.Properties.Where(p => p.Metadata.ClrType == typeof(DateTime)))
                if (property.CurrentValue is DateTime value && value == default)
                    property.CurrentValue = DateTime.UtcNow;
        return db.SaveChangesAsync();
    }
    private static async Task Seed(PianoBeautyDbContext db)
    {
        var role = new Role { RoleId = 1001, RoleCode = "REPAIR_TECHNICIAN", RoleName = "Technician" };
        var user = new User { UserId = 1, Role = role, RoleId = 1001, Username = "tech", FullName = "Tech", PasswordHash = "test", IsActive = true };
        var brand = new Brand { BrandId = 1, BrandName = "Brand" };
        var model = new InstrumentModel { ModelId = 1, BrandId = 1, Brand = brand, ModelName = "Model", InstrumentTypeId = 1 };
        var type = new InstrumentType { InstrumentTypeId = 1, TypeName = "Piano" };
        db.AddRange(
            user,
            model,
            type,
            new WarehouseLocation { LocationId = 1, LocationCode = "TEST-1", LocationName = "Test", IsActive = true },
            new MoneySource { MoneySourceId = 1, Name = "Cash" });
        await Save(db);
    }

    [Fact]
    public async Task PriceVersionsTrackChangesAndSeparateSurplus()
    {
        await using var db = Database();
        await Seed(db);
        var first = new Instrument { InstrumentId = 1, ModelId = 1, InstrumentTypeId = 1, InventoryNumber = "A", Condition = "Mới", Status = "Available", PurchasePrice = 100 };
        await InventoryValuation.AssignVersionAsync(db, first, default);
        db.Instruments.Add(first);
        await Save(db);
        var same = new Instrument { InstrumentId = 2, ModelId = 1, InstrumentTypeId = 1, InventoryNumber = "B", Condition = "New", Status = "Available", PurchasePrice = 100 };
        await InventoryValuation.AssignVersionAsync(db, same, default);
        db.Instruments.Add(same);
        await Save(db);
        same.PriceVersion.Should().Be(first.PriceVersion);
        var changed = new Instrument { InstrumentId = 3, ModelId = 1, InstrumentTypeId = 1, InventoryNumber = "C", Condition = "New", Status = "Available", PurchasePrice = 200 };
        await InventoryValuation.AssignVersionAsync(db, changed, default);
        db.Instruments.Add(changed);
        await Save(db);
        changed.PriceVersion!.Version.Should().Be(2);
        var surplus = new Instrument { InstrumentId = 4, ModelId = 1, InstrumentTypeId = 1, InventoryNumber = "D", Condition = "New", Status = "Available", PurchasePrice = 200, IsSurplus = true };
        await InventoryValuation.AssignVersionAsync(db, surplus, default);
        db.Instruments.Add(surplus);
        await Save(db);
        surplus.PurchasePrice.Should().Be(0);
        surplus.PriceVersion!.IsSurplus.Should().BeTrue();
        first.PurchasePrice.Should().Be(100);
    }

    [Fact]
    public async Task ConditionModelSellingPriceIsSharedAcrossStatusesAndInheritedByNewSerials()
    {
        await using var db = Database();
        await Seed(db);
        var first = new Instrument { InstrumentId = 1, ModelId = 1, InstrumentTypeId = 1, InventoryNumber = "PRICE-1", SerialNumber = "123rgv", Condition = "Repaired", Status = "Available", PurchasePrice = 100, CurrentCostPrice = 120 };
        var second = new Instrument { InstrumentId = 2, ModelId = 1, InstrumentTypeId = 1, InventoryNumber = "PRICE-2", SerialNumber = "1gt", Condition = "Used", Status = "Repaired", PurchasePrice = 200, CurrentCostPrice = 230 };
        var differentStatus = new Instrument { InstrumentId = 3, ModelId = 1, InstrumentTypeId = 1, InventoryNumber = "PRICE-3", Condition = "Used", Status = "Out-for-repair", PurchasePrice = 300 };
        db.AddRange(first, second, differentStatus);
        await Save(db);
        var controller = As(new InstrumentSellingPricesController(ControllerTestSender.Create(db, new Actor(1))), "BUSINESS_OWNER");

        (await controller.SetPrice(new(1, "Used", 500, 1), default)).Should().BeOfType<OkObjectResult>();
        await InstrumentSellingPrices.ApplyAsync(db, [first, second, differentStatus]);

        first.SellingPrice.Should().Be(500);
        second.SellingPrice.Should().Be(500);
        differentStatus.SellingPrice.Should().Be(500);
        first.PurchasePrice.Should().Be(100);
        second.PurchasePrice.Should().Be(200);
        second.CurrentCostPrice.Should().Be(230);
        var future = new Instrument { InstrumentId = 4, ModelId = 1, InstrumentTypeId = 1, InventoryNumber = "PRICE-4", Condition = "Đã sửa chữa", Status = "Có sẵn", PurchasePrice = 400 };
        db.Add(future);
        await Save(db);
        await InstrumentSellingPrices.ApplyAsync(db, [future]);
        future.SellingPrice.Should().Be(500);
        var item = new OutboundOrderItem
        {
            OutboundOrderItemId = 1,
            Instrument = first,
            InstrumentId = 1,
            FromLocationId = 1,
            SalePrice = first.SellingPrice,
            OutboundOrder = new OutboundOrder { OrderCode = "PRICE-SNAPSHOT", Status = "Assigned", CreatedBy = 1 }
        };
        db.Add(item);
        await Save(db);

        first.Status = "Dispatching";
        second.Status = "Reserved";
        (await controller.SetPrice(new(1, "Repaired", 600, 1), default)).Should().BeOfType<OkObjectResult>();
        await InstrumentSellingPrices.ApplyAsync(db, [first, second, differentStatus, future]);

        first.SellingPrice.Should().Be(600);
        second.SellingPrice.Should().Be(600);
        differentStatus.SellingPrice.Should().Be(600);
        future.SellingPrice.Should().Be(600);
        item.SalePrice.Should().Be(500);
        (await db.InstrumentSellingPriceGroups.CountAsync()).Should().Be(1);
        (await db.BusinessAuditEntries.CountAsync(a => a.EntityType == "InstrumentSellingPriceGroup")).Should().Be(2);
    }

    [Fact]
    public async Task SellingPricesAreIndependentAcrossBrandsModelsAndConditionsButSharedAcrossStatuses()
    {
        await using var db = Database();
        await Seed(db);
        db.Brands.Add(new Brand { BrandId = 2, BrandName = "Other brand" });
        db.InstrumentModels.Add(new InstrumentModel { ModelId = 2, BrandId = 2, ModelName = "Model", InstrumentTypeId = 1 });
        db.InstrumentModels.Add(new InstrumentModel { ModelId = 3, BrandId = 1, ModelName = "Other model", InstrumentTypeId = 1 });
        await Save(db);
        var controller = As(new InstrumentSellingPricesController(ControllerTestSender.Create(db, new Actor(1))), "BUSINESS_OWNER");
        (await controller.SetPrice(new(1, "New", 100, 1), default)).Should().BeOfType<OkObjectResult>();
        (await controller.SetPrice(new(1, "Used", 200, 1), default)).Should().BeOfType<OkObjectResult>();
        (await controller.SetPrice(new(1, "Unrepairable", 50, 1), default)).Should().BeOfType<OkObjectResult>();
        (await controller.SetPrice(new(2, "New", 300, 2), default)).Should().BeOfType<OkObjectResult>();
        (await controller.SetPrice(new(3, "New", 400, 1), default)).Should().BeOfType<OkObjectResult>();
        var items = new[]
        {
            new Instrument { ModelId = 1, Condition = "New", Status = "Available" },
            new Instrument { ModelId = 1, Condition = "New", Status = "Reserved" },
            new Instrument { ModelId = 1, Condition = "Used", Status = "Repaired" },
            new Instrument { ModelId = 1, Condition = "Unrepairable", Status = "PendingDisposal" },
            new Instrument { ModelId = 1, Condition = "New", Status = "Dispatching" },
            new Instrument { ModelId = 1, Condition = "New", Status = "Lost" },
            new Instrument { ModelId = 1, Condition = "Unrepairable", Status = "Scrapped" },
            new Instrument { ModelId = 2, Condition = "New", Status = "Available" },
            new Instrument { ModelId = 3, Condition = "New", Status = "Available" },
            new Instrument { ModelId = 2, Condition = "Used", Status = "Repaired" }
        };
        await InstrumentSellingPrices.ApplyAsync(db, items);
        items
            .Select(i => i.SellingPrice)
            .Should()
            .Equal(100m, 100m, 200m, 50m, 100m, 100m, 50m, 300m, 400m, null);
        items[0].Condition = "Used";
        await InstrumentSellingPrices.ApplyAsync(db, [items[0]]);
        items[0].SellingPrice.Should().Be(200);
    }

    [Theory]
    [InlineData(-1, 0)]
    [InlineData(123, 3)]
    public async Task SellingPriceRejectsNegativeAmountsAndMoreThanTwoDecimalPlaces(int amount, int scale)
    {
        await using var db = Database();
        await Seed(db);
        var controller = As(new InstrumentSellingPricesController(ControllerTestSender.Create(db, new Actor(1))), "BUSINESS_OWNER");
        var price = scale == 0 ? amount : amount / 1000m;
        (await controller.SetPrice(new(1, "New", price, 1), default)).Should().BeOfType<BadRequestObjectResult>();
        (await db.InstrumentSellingPriceGroups.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task LegacyPriceConfigurationAndRepairAssessmentUseTheMatchingConditionPrice()
    {
        await using var db = Database();
        await Seed(db);
        var first = new Instrument { InstrumentId = 1, ModelId = 1, InstrumentTypeId = 1, InventoryNumber = "MODEL-1", Condition = "New", Status = "Available", PurchasePrice = 100 };
        var second = new Instrument { InstrumentId = 2, ModelId = 1, InstrumentTypeId = 1, InventoryNumber = "MODEL-2", Condition = "Used", Status = "Repaired", PurchasePrice = 200 };
        await InventoryValuation.AssignVersionAsync(db, first, default);
        await InventoryValuation.AssignVersionAsync(db, second, default);
        first.PriceVersion!.SellingPrice = 10;
        second.PriceVersion!.SellingPrice = 20;
        db.AddRange(first, second);
        await Save(db);
        var owner = As(BusinessInventoryControllerFactory.Create(db, new Actor(1)), "BUSINESS_OWNER");

        (await owner.SellingPrice(first.InstrumentPriceVersionId!.Value, new(500), default)).Should().BeOfType<OkObjectResult>();
        await InstrumentSellingPrices.ApplyAsync(db, [first, second]);
        first.SellingPrice.Should().Be(500);
        second.SellingPrice.Should().BeNull();
        (await owner.SellingPrice(second.InstrumentPriceVersionId!.Value, new(450), default)).Should().BeOfType<OkObjectResult>();
        db.InstrumentAssessments.Add(new InstrumentAssessment { InstrumentId = 2, EstimatedCost = 600, Reason = "Repair estimate", ReportedBy = 1 });
        await Save(db);

        var result = (await owner.Assessments(default)).Should().BeOfType<OkObjectResult>().Subject;
        var assessment = System.Text.Json.JsonSerializer.SerializeToElement(result.Value).EnumerateArray().Single();
        assessment.GetProperty("SellingPrice").GetDecimal().Should().Be(450);
        assessment.GetProperty("MissingSellingPrice").GetBoolean().Should().BeFalse();
        assessment.GetProperty("CostWarning").GetBoolean().Should().BeTrue();
    }

    [Theory]
    [InlineData("", 1)]
    [InlineData("Unknown", 1)]
    [InlineData("New", 2)]
    public async Task SellingPriceRejectsInvalidConditionAndMismatchedBrand(string condition, long brandId)
    {
        await using var db = Database();
        await Seed(db);
        var owner = As(new InstrumentSellingPricesController(ControllerTestSender.Create(db, new Actor(1))), "BUSINESS_OWNER");
        (await owner.SetPrice(new(1, condition, 100, brandId), default)).Should().BeOfType<BadRequestObjectResult>();
        (await db.InstrumentSellingPriceGroups.CountAsync()).Should().Be(0);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task AllocationUsesCheapestThenSmallestAndReturnsUnusedToSource(bool linkedToOutbound)
    {
        await using var db = Database();
        await Seed(db);
        var spare = new SparePart { SparePartId = 1, PartCode = "P", PartName = "Part", Unit = "Cái", StockQuantity = 11 };
        var instrument = new Instrument { InstrumentId = 1, ModelId = 1, InstrumentTypeId = 1, InventoryNumber = "INS", Condition = "Used", Status = "Under-repair" };
        var order = new RepairOrder { RepairOrderId = 1, Instrument = instrument, InstrumentId = 1, TechnicianId = 1, Status = "APPROVED" };
        var detail = new RepairDetail { RepairDetailId = 1, RepairOrder = order, RepairOrderId = 1, Description = "Repair", Status = "IN_PROGRESS" };
        var part = new RepairPart { RepairPartId = 1, RepairDetail = detail, RepairDetailId = 1, SparePartId = 1, PartName = "Part", Quantity = 5 };
        db.AddRange(
            spare,
            part,
            new SparePartLot { SparePartLotId = 1, SparePartId = 1, ContainerName = "Large", UnitCost = 10, ReceivedQuantity = 5, RemainingQuantity = 5 },
            new SparePartLot { SparePartLotId = 2, SparePartId = 1, ContainerName = "Small", UnitCost = 10, ReceivedQuantity = 2, RemainingQuantity = 2 },
            new SparePartLot { SparePartLotId = 3, SparePartId = 1, ContainerName = "Expensive", UnitCost = 20, ReceivedQuantity = 4, RemainingQuantity = 4 });
        if (linkedToOutbound)
            db.OutboundOrders.Add(new OutboundOrder
            {
                OrderCode = "XK-REPAIR-TEST",
                Status = "Assigned",
                CreatedBy = 1,
                Items = [new OutboundOrderItem { Instrument = instrument, RepairOrder = order, FromLocationId = 1 }]
            });
        await Save(db);
        var warehouse = As(BusinessInventoryControllerFactory.Create(db, new Actor(1)), "WAREHOUSE_STAFF");
        (await warehouse.IssueMaterials(1, default)).Should().BeOfType<OkResult>();
        (await db.RepairOrders.SingleAsync()).IsMaterialsIssued.Should().BeTrue();
        (await warehouse.IssueMaterials(1, default)).Should().BeOfType<ConflictObjectResult>();
        (await db.RepairOrders.SingleAsync()).Status = "IN_PROGRESS";
        await Save(db);
        var allocations = await db.RepairMaterialAllocations
            .OrderBy(a => a.RepairMaterialAllocationId)
            .ToListAsync();
        var issue = await db.SparePartIssues
            .Include(i => i.Items)
            .ThenInclude(i => i.Allocations)
            .SingleAsync();
        issue.Source.Should().Be(SparePartIssue.Workshop);
        issue.RepairDetailId.Should().Be(detail.RepairDetailId);
        issue.Items.Single().IssuedQuantity.Should().Be(5);
        issue.Items.Single().Allocations.Count.Should().Be(2);
        allocations[0].SparePartLotId.Should().Be(2);
        allocations[0].Quantity.Should().Be(2);
        allocations[1].SparePartLotId.Should().Be(1);
        allocations[1].Quantity.Should().Be(3);
        (await db.RepairParts.SingleAsync()).TotalCost.Should().Be(50);
        (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(6);
        var controller = As(BusinessInventoryControllerFactory.Create(db, new Actor(1)), "REPAIR_TECHNICIAN");
        (await controller.MaterialUsage(allocations[0].RepairMaterialAllocationId, new(1), default)).Should().BeOfType<OkResult>();
        (await controller.MaterialUsage(allocations[1].RepairMaterialAllocationId, new(2), default)).Should().BeOfType<OkResult>();
        (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(8);
        (await db.RepairParts.SingleAsync()).TotalCost.Should().Be(30);
        (await controller.MaterialUsage(allocations[0].RepairMaterialAllocationId, new(1), default)).Should().BeOfType<ConflictObjectResult>();
        (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(8);
    }

    [Fact]
    public async Task DeliveryFinalizesOnlyDispatchedProductsAndKeepsIncidentsInTheirWarehouseState()
    {
        await using var db = Database();
        await Seed(db);
        var order = new OutboundOrder { OutboundOrderId = 1, OrderCode = "DISPATCH", Status = "Completed", SalesChannel = "Unclassified", CreatedBy = 1, IsLiquidation = true };
        var conditions = new[] { "New", "Unrepairable", "Used", "New" };
        var statuses = new[] { "Dispatching", "Dispatching", "Out-for-repair", "Lost" };
        for (var index = 0; index < conditions.Length; index++)
            order.Items.Add(new OutboundOrderItem
            {
                OutboundOrderItemId = index + 1,
                InstrumentId = index + 1,
                FromLocationId = 1,
                WasIssued = index < 2,
                Instrument = new Instrument
                {
                    InstrumentId = index + 1,
                    ModelId = 1,
                    InstrumentTypeId = 1,
                    InventoryNumber = $"DISPATCH-{index}",
                    Condition = conditions[index],
                    Status = statuses[index],
                    LocationId = index == 2 ? 1 : null
                }
            });
        db.Add(order);
        await Save(db);
        var accounting = As(new AccountingController(ControllerTestSender.Create(db, new Actor(1))), "BUSINESS_OWNER");

        (await accounting.Delivery(1, default)).Should().BeOfType<OkResult>();

        order.DeliveredAt.Should().NotBeNull();
        order.Items.Single(i => i.InstrumentId == 1).Instrument.Status.Should().Be("Sold");
        order.Items.Single(i => i.InstrumentId == 2).Instrument.Status.Should().Be("Scrapped");
        order.Items.Single(i => i.InstrumentId == 3).Instrument.Status.Should().Be("Out-for-repair");
        order.Items.Single(i => i.InstrumentId == 3).Instrument.LocationId.Should().Be(1);
        order.Items.Single(i => i.InstrumentId == 4).Instrument.Status.Should().Be("Lost");
        var deliveredAt = order.DeliveredAt;
        var revision = order.Revision;
        (await accounting.Delivery(1, default)).Should().BeOfType<OkResult>();
        order.DeliveredAt.Should().Be(deliveredAt);
        order.Revision.Should().Be(revision);
    }

    [Theory]
    [InlineData("New", "Sold")]
    [InlineData("Unrepairable", "Scrapped")]
    public async Task ReconciliationWithDeliveryDateFinalizesDispatchedInstruments(string condition, string expectedStatus)
    {
        await using var db = Database();
        await Seed(db);
        var instrument = new Instrument { InstrumentId = 1, ModelId = 1, InstrumentTypeId = 1, InventoryNumber = "DISPATCH-RECONCILE", Condition = condition, Status = "Dispatching" };
        var order = new OutboundOrder { OutboundOrderId = 1, OrderCode = "DISPATCH-RECONCILE", Status = "Completed", CreatedBy = 1 };
        order.Items.Add(new OutboundOrderItem { OutboundOrderItemId = 1, InstrumentId = 1, Instrument = instrument, FromLocationId = 1, WasIssued = true, CostPrice = 40 });
        db.Add(order);
        await Save(db);
        var accounting = As(new AccountingController(ControllerTestSender.Create(db, new Actor(1))), "BUSINESS_OWNER");

        (await accounting.ReconcileHistory(1, new("Retail", DateTime.UtcNow, [new(1, 100, 40)]), default)).Should().BeOfType<OkResult>();

        order.DeliveredAt.Should().NotBeNull();
        instrument.Status.Should().Be(expectedStatus);
    }

    [Fact]
    public async Task ReceivedReturnReversesRevenueAndRefundSettlesSeparateCash()
    {
        await using var db = Database();
        await Seed(db);
        var instrument = new Instrument { InstrumentId = 1, ModelId = 1, InstrumentTypeId = 1, InventoryNumber = "INS", Condition = "New", Status = "Sold", PurchasePrice = 40, CurrentCostPrice = 40 };
        var order = new OutboundOrder { OutboundOrderId = 1, OrderCode = "ORDER", Status = "Completed", SalesChannel = "Retail", CreatedBy = 1, DeliveredAt = DateTime.UtcNow };
        var item = new OutboundOrderItem
        {
            OutboundOrderItemId = 1,
            OutboundOrder = order,
            OutboundOrderId = 1,
            Instrument = instrument,
            InstrumentId = 1,
            FromLocationId = 1,
            SalePrice = 100,
            CostPrice = 40,
            WasIssued = true
        };
        db.Add(item);
        await Save(db);
        var accounting = As(new AccountingController(ControllerTestSender.Create(db, new Actor(1))), "BUSINESS_OWNER");
        (await accounting.RecordCash(new("sale", 1, "In", "SalePayment", 100, DateTime.UtcNow, 1, null, "Retail", ""), default)).Should().BeOfType<OkObjectResult>();
        var request = As(BusinessInventoryControllerFactory.Create(db, new Actor(1)), "BUSINESS_OWNER");
        (await request.RequestReturn(new("return", 1, "Changed mind"), default)).Should().BeOfType<OkResult>();
        var record = await db.CustomerReturns.SingleAsync();
        var warehouse = As(BusinessInventoryControllerFactory.Create(db, new Actor(1)), "WAREHOUSE_STAFF");
        (await warehouse.ReceiveReturn(record.CustomerReturnId, new(1), default)).Should().BeOfType<OkResult>();
        instrument.Status.Should().Be("PendingInspection");
        instrument.LocationId.Should().Be(1);
        (await warehouse.ReceiveReturn(record.CustomerReturnId, new(1), default)).Should().BeOfType<ConflictObjectResult>();
        (await accounting.RecordCash(new("refund", 1, "Out", "Refund", 100, DateTime.UtcNow, 1, null, "Retail", ""), default)).Should().BeOfType<OkObjectResult>();
        (await accounting.RecordCash(new("refund-too-much", 1, "Out", "Refund", 1, DateTime.UtcNow, 1, null, "Retail", ""), default)).Should().BeOfType<BadRequestObjectResult>();
        (await accounting.Completion(1, new(true), default)).Should().BeOfType<ConflictObjectResult>();
        var technician = As(BusinessInventoryControllerFactory.Create(db, new Actor(1)), "REPAIR_TECHNICIAN");
        (await technician.InspectReturn(record.CustomerReturnId, new("Passed"), default)).Should().BeOfType<OkResult>();
        (await accounting.Completion(1, new(true), default)).Should().BeOfType<OkResult>();
        order.IsBusinessCompleted.Should().BeTrue();
        instrument.Status.Should().Be("Available");
        (await db.CashEntries.SumAsync(e => e.Direction == "In" ? e.Amount : -e.Amount)).Should().Be(0);
    }

    [Fact]
    public async Task SalarySnapshotDoesNotChangeWhenOwnerUpdatesSalary()
    {
        await using var db = Database();
        await Seed(db);
        var accounting = As(new AccountingController(ControllerTestSender.Create(db, new Actor(1))), "BUSINESS_OWNER");
        (await accounting.Salary(new(1, 100, new DateTime(2026, 1, 1)), default)).Should().BeOfType<OkObjectResult>();
        await accounting.GeneratePayroll(new(2026, 1), default);
        await accounting.Salary(new(1, 200, new DateTime(2026, 2, 1)), default);
        await accounting.GeneratePayroll(new(2026, 1), default);
        (await db.PayrollEntries.SingleAsync()).Amount.Should().Be(100);
        await accounting.GeneratePayroll(new(2026, 2), default);
        (await db.PayrollEntries.SingleAsync(p => p.Month == 2)).Amount.Should().Be(200);
        var payroll = await db.PayrollEntries.SingleAsync(p => p.Month == 1);
        await accounting.RecordCash(new(
            "salary-payment",
            1,
            "Out",
            "Salary",
            40,
            DateTime.UtcNow,
            null,
            payroll.PayrollEntryId,
            "Unallocated",
            ""), default);
        payroll.PaidAmount.Should().Be(40);
        (await accounting.RecordCash(new(
            "salary-payment",
            1,
            "Out",
            "Salary",
            40,
            DateTime.UtcNow,
            null,
            payroll.PayrollEntryId,
            "Unallocated",
            ""), default)).Should().BeOfType<OkObjectResult>();
        payroll.PaidAmount.Should().Be(40);
        (await accounting.RecordCash(new(
            "salary-overpay",
            1,
            "Out",
            "Salary",
            70,
            DateTime.UtcNow,
            null,
            payroll.PayrollEntryId,
            "Unallocated",
            ""), default)).Should().BeOfType<BadRequestObjectResult>();
        payroll.PaidAmount.Should().Be(40);
    }

    [Fact]
    public async Task OwnerApprovalOfUnrepairableReportMakesInstrumentEligibleForLiquidation()
    {
        await using var db = Database();
        await Seed(db);
        var instrument = new Instrument
        {
            InstrumentId = 1,
            ModelId = 1,
            InstrumentTypeId = 1,
            InventoryNumber = "USED",
            Condition = "Used",
            Status = "Out-for-repair",
            LocationId = 1,
            PurchasePrice = 10,
            CurrentCostPrice = 10
        };
        await InventoryValuation.AssignVersionAsync(db, instrument, default);
        instrument.PriceVersion!.SellingPrice = 20;
        db.Instruments.Add(instrument);
        await Save(db);
        var tech = As(BusinessInventoryControllerFactory.Create(db, new Actor(1)), "REPAIR_TECHNICIAN");
        (await tech.Assessment(new(1, null, true, 50, "Không thể sửa"), default)).Should().BeOfType<OkResult>();
        instrument.Condition.Should().Be("Used");
        instrument.Status.Should().Be("Out-for-repair");
        var owner = As(BusinessInventoryControllerFactory.Create(db, new Actor(1)), "BUSINESS_OWNER");
        var id = (await db.InstrumentAssessments.SingleAsync()).InstrumentAssessmentId;
        (await owner.ReviewAssessment(id, new(true), default)).Should().BeOfType<OkResult>();
        instrument.Condition.Should().Be("Unrepairable");
        instrument.Status.Should().Be("PendingDisposal");
        PianoBeauty.Domain.InventoryLifecycle.CanIssue(instrument, true).Should().BeTrue();
        PianoBeauty.Domain.InventoryLifecycle.CanIssue(instrument, false).Should().BeFalse();
        (await owner.ReviewAssessment(id, new(true), default)).Should().BeOfType<ConflictObjectResult>();
    }

    [Fact]
    public async Task StocktakeApprovalAppliesLossOnceAndDetectsSubsequentMovement()
    {
        await using var db = Database();
        await Seed(db);
        var staffRole = new Role { RoleId = 1002, RoleCode = "WAREHOUSE_STAFF", RoleName = "Warehouse staff" };
        db.Add(new User { UserId = 2, Username = "staff", FullName = "Staff", PasswordHash = "test", IsActive = true, Role = staffRole });
        var first = new Instrument { InstrumentId = 1, InventoryNumber = "FIRST", ModelId = 1, InstrumentTypeId = 1, Condition = "New", Status = "Available", LocationId = 1 };
        db.Add(first);
        await Save(db);
        var owner = As(BusinessInventoryControllerFactory.Create(db, new Actor(1)), "BUSINESS_OWNER");
        var staff = As(BusinessInventoryControllerFactory.Create(db, new Actor(2)), "WAREHOUSE_STAFF");
        await owner.CreateStocktake(new("Count", 2, [1]), default);
        var session = await db.StocktakeSessions.Include(s => s.Lines).SingleAsync();
        (await staff.SubmitCount(
            session.StocktakeSessionId,
            [new(session.Lines[0].StocktakeLineId, 0, false, "Không tìm thấy")],
            default)).Should().BeOfType<OkResult>();
        (await owner.ReviewCount(session.StocktakeSessionId, new(true), default)).Should().BeOfType<OkResult>();
        first.Status.Should().Be("Lost");
        first.LocationId.Should().BeNull();
        (await owner.ReviewCount(session.StocktakeSessionId, new(true), default)).Should().BeOfType<ConflictObjectResult>();
        (await db.InventoryTransactions.CountAsync(t => t.ReferenceType == "StocktakeSession")).Should().Be(1);

        var second = new Instrument { InstrumentId = 2, InventoryNumber = "SECOND", ModelId = 1, InstrumentTypeId = 1, Condition = "New", Status = "Available", LocationId = 1 };
        db.Add(second);
        await Save(db);
        await owner.CreateStocktake(new("Second count", 2, [1]), default);
        var other = await db.StocktakeSessions
            .Include(s => s.Lines)
            .SingleAsync(s => s.Title == "Second count");
        await staff.SubmitCount(other.StocktakeSessionId, [new(other.Lines[0].StocktakeLineId, 0, false, "Thiếu")], default);
        second.Status = "Reserved";
        second.UpdatedAt = DateTime.UtcNow;
        await Save(db);
        (await owner.ReviewCount(other.StocktakeSessionId, new(true), default)).Should().BeOfType<ConflictObjectResult>();
        second.Status.Should().Be("Reserved");
        other.Status.Should().Be("Submitted");
    }

    [Fact]
    public async Task MixedPurchaseOrderReceivingRecordsPartLotsAndInstrumentPricesExactlyOnce()
    {
        await using var db = Database();
        await Seed(db);
        var part = new SparePart { SparePartId = 1, PartCode = "PART", PartName = "Part", Unit = "Cái" };
        var batch = new Batch
        {
            BatchId = 1,
            BatchCode = "PO-MIXED",
            Status = "Inspecting",
            BatchItems = [
            new BatchItem { BatchItemId = 1, ModelId = 1, InstrumentTypeId = 1, Condition = "New", Quantity = 1, ProposedPurchasePrice = 100 },
            new BatchItem { BatchItemId = 2, ModelId = 1, InstrumentTypeId = 1, Condition = "New", IsSparePart = true, SparePartId = 1, Quantity = 2, ProposedPurchasePrice = 10 }]
        };
        var record = new ReceivingRecord { ReceivingRecordId = 1, ReceivingCode = "RCV-MIXED", Batch = batch, BatchId = 1, Status = "Inspecting", CreatedBy = 1, ReceivedDate = DateTime.UtcNow };
        record.Instruments.Add(new ReceivingInstrument
        {
            ReceivingInstrumentId = 1,
            ModelId = 1,
            InstrumentTypeId = 1,
            SerialNumber = "MIXED-SERIAL",
            Condition = "New",
            LocationId = 1,
            InspectionResult = "Pending",
            PurchasePrice = 999,
            CurrentCostPrice = 999
        });
        record.QuantityEntries.Add(new ReceivingQuantityEntry
        {
            ReceivingQuantityEntryId = 1,
            BatchItemId = 1,
            ModelId = 1,
            InstrumentTypeId = 1,
            ContainerName = "Instrument",
            InstrumentName = "Piano",
            Quantity = 1,
            LocationId = 1,
            CreatedBy = 1
        });
        record.QuantityEntries.Add(new ReceivingQuantityEntry
        {
            ReceivingQuantityEntryId = 2,
            BatchItemId = 2,
            ModelId = 1,
            InstrumentTypeId = 1,
            ContainerName = "Parts",
            InstrumentName = "Part",
            Quantity = 2,
            LocationId = 1,
            CreatedBy = 1
        });
        db.AddRange(part, record);
        await Save(db);
        using var uow = new UnitOfWork(db);
        var handler = new InspectReceivingRecordCommandHandler(uow, new Actor(1));
        var command = new InspectReceivingRecordCommand(1, new InspectReceivingRecordDto { Result = "Passed", LineResults = [new ReceivingLineInspectionItemDto { ReceivingInstrumentId = 1, Result = "Passed" }] });
        (await handler.Handle(command, default)).IsSuccess.Should().BeTrue();
        part.StockQuantity.Should().Be(2);
        var lot = await db.SparePartLots.SingleAsync();
        lot.UnitCost.Should().Be(10);
        lot.RemainingQuantity.Should().Be(2);
        lot.ReceivingQuantityEntryId.Should().Be(2);
        (await db.Instruments.SingleAsync()).PurchasePrice.Should().Be(100);
        (await handler.Handle(command, default)).StatusCode.Should().Be(409);
        part.StockQuantity.Should().Be(2);
        (await db.SparePartLots.CountAsync()).Should().Be(1);
    }

    [Fact]
    public async Task HistoricalOrdersRequireExplicitPricesBeforeSettlement()
    {
        await using var db = Database();
        await Seed(db);
        var order = new OutboundOrder { OutboundOrderId = 1, OrderCode = "HISTORICAL", Status = "Completed", CreatedBy = 1, SalesChannel = "Unclassified", DeliveredAt = DateTime.UtcNow };
        db.Add(new OutboundOrderItem
        {
            OutboundOrderItemId = 1,
            OutboundOrder = order,
            InstrumentId = 1,
            WasIssued = true,
            FromLocationId = 1,
            Instrument = new Instrument { InstrumentId = 1, ModelId = 1, InstrumentTypeId = 1, InventoryNumber = "HISTORICAL-INS", Condition = "New", Status = "Sold" }
        });
        await Save(db);
        var accounting = As(new AccountingController(ControllerTestSender.Create(db, new Actor(1))), "BUSINESS_OWNER");
        (await accounting.Completion(1, new(true), default)).Should().BeOfType<ConflictObjectResult>();
        (await accounting.ReconcileHistory(1, new("Wholesale", DateTime.UtcNow, [new(1, 100, 60)]), default)).Should().BeOfType<OkResult>();
        order.SalesChannel.Should().Be("Wholesale");
        order.Items.Single().SalePrice.Should().Be(100);
        order.Items.Single().CostPrice.Should().Be(60);
        (await accounting.ReconcileHistory(1, new("Retail", DateTime.UtcNow, [new(1, 900, 900)]), default)).Should().BeOfType<ConflictObjectResult>();
        (await accounting.RecordCash(new("historical-payment", 1, "In", "SalePayment", 100, DateTime.UtcNow, 1, null, "Wholesale", ""), default)).Should().BeOfType<OkObjectResult>();
        (await accounting.Completion(1, new(true), default)).Should().BeOfType<OkResult>();
    }

    [Fact]
    public async Task RepairRecalculationPreservesKnownCostBasisBeyondPurchasePrice()
    {
        await using var db = Database();
        await Seed(db);
        var instrument = new Instrument
        {
            InstrumentId = 1,
            ModelId = 1,
            InstrumentTypeId = 1,
            InventoryNumber = "LEGACY-COST",
            Condition = "Used",
            Status = "Out-for-repair",
            PurchasePrice = 40,
            CurrentCostPrice = 100,
            CostBasisAdjustment = 60
        };
        db.Add(instrument);
        await Save(db);
        await InventoryValuation.RecalculateCostAsync(db, 1, default);
        await Save(db);
        instrument.PurchasePrice.Should().Be(40);
        instrument.CurrentCostPrice.Should().Be(100);
        var summary = await new RepairPartRepository(db).GetCostByInstrumentIdAsync(1);
        summary!.CurrentCostPrice.Should().Be(100);
        summary.PurchasePrice.Should().Be(40);
    }
}
