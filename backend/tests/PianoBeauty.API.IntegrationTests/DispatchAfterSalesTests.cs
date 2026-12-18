using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Controllers;
using PianoBeauty.API.Services;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Repairs.Commands;
using PianoBeauty.Application.Features.Repairs.DTOs;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.Infrastructure.Persistence.Repositories;
using System.Text.Json.Nodes;

namespace PianoBeauty.API.IntegrationTests;

public partial class BusinessOperationsTests
{
    [Fact]
    public async Task AssignedTechnicianStoresOnlyFailedOnSiteInstrumentsAndCannotRepeat()
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "Delivering", "New", "Repaired");
        db.WarehouseLocations.Add(new WarehouseLocation
        {
            LocationId = 7,
            LocationCode = "TL-TEST",
            Zone = "Thanh lý",
            LocationType = "INSTRUMENT",
            IsActive = true
        });
        db.WarehouseLocations.Add(new WarehouseLocation
        {
            LocationId = 8,
            LocationCode = "PK-TEST",
            Zone = "Phụ kiện",
            LocationType = "ACCESSORY",
            IsActive = true
        });
        var dispatch = await db.DispatchOrders
            .Include(d => d.OutboundOrder)
            .ThenInclude(o => o.Items)
            .SingleAsync();
        var ids = dispatch.OutboundOrder.Items.Select(i => i.InstrumentId).Order().ToArray();
        db.Accessories.Add(new Accessory { AccessoryId = 90, AccessoryCode = "COVER-ONSITE", AccessoryName = "Cover", StockQuantity = 2, Unit = "Cái" });
        var repair = new JsonObject
        {
            ["status"] = "Approved",
            ["staffId"] = 1,
            ["repairResult"] = "Unrepairable",
            ["instrumentIds"] = new JsonArray(ids.Select(i => (JsonNode?)JsonValue.Create(i)).ToArray()),
            ["instrumentReports"] = new JsonArray(new JsonObject { ["instrumentId"] = ids[0], ["repairResult"] = "Unrepairable" },
                new JsonObject { ["instrumentId"] = ids[1], ["repairResult"] = "Repaired" })
        };
        dispatch.OutboundOrder.WorkflowData = $"[DELIVERY_INFO:{{\"customerReceivedAt\":\"{DateTime.UtcNow:O}\"}}:DELIVERY_INFO]"
            + $"[ON_SITE_REPAIR:{repair.ToJsonString()}:ON_SITE_REPAIR]"
            + $"[ACCESSORY_ITEMS:[{{\"accessoryId\":90,\"quantity\":1,\"notes\":\"[ATTACHED_TO_INSTRUMENT:{ids[0]}]\"}},{{\"accessoryId\":90,\"quantity\":1,\"notes\":\"[ATTACHED_TO_INSTRUMENT:{ids[1]}]\"}}]:ACCESSORY_ITEMS]";
        await Save(db);
        var sale = As(DispatchControllerFactory.Create(db, new Actor(1)), "SALE_STAFF");
        (await sale.Update(id, new(0, Status: "Delivered"), default)).Should().BeOfType<ConflictObjectResult>();
        var other = As(DispatchControllerFactory.Create(db, new Actor(2)), "TECHNICIAN");
        (await other.StoreOnSiteFailure(id, new(0, 7), default)).Should().BeOfType<ForbidResult>();
        var tech = As(DispatchControllerFactory.Create(db, new Actor(1)), "TECHNICIAN");
        (await tech.StoreOnSiteFailure(id, new(0, 1), default)).Should().BeOfType<BadRequestObjectResult>();
        (await tech.StoreOnSiteFailure(id, new(0, 7), default)).Should().BeOfType<BadRequestObjectResult>();
        (await tech.StoreOnSiteFailure(id, new(0, 7, [new(90, 1)]), default)).Should().BeOfType<BadRequestObjectResult>();
        (await tech.StoreOnSiteFailure(id, new(0, 7, [new(90, 8)]), default)).Should().BeOfType<OkResult>();
        (await tech.StoreOnSiteFailure(id, new(1, 7), default)).Should().BeOfType<ConflictObjectResult>();
        db.ChangeTracker.Clear();
        var instruments = await db.Instruments.OrderBy(i => i.InstrumentId).ToListAsync();
        instruments[0].Status.Should().Be("PendingDisposal");
        instruments[0].LocationId.Should().Be(7);
        instruments[1].Status.Should().Be("Dispatching");
        (await db.CustomerReturns.CountAsync()).Should().Be(1);
        (await db.InventoryTransactions.CountAsync()).Should().Be(1);
        (await db.Accessories.SingleAsync(accessory => accessory.AccessoryId == 90)).StockQuantity.Should().Be(3);
        (await db.Accessories.SingleAsync(accessory => accessory.AccessoryId == 90)).LocationId.Should().Be(8);
        var savedOrder = await db.OutboundOrders.SingleAsync();
        var accessoryRows = PianoBeauty.Application.Features.Inventory.Queries.GetOutboundOrderByIdQueryHandler.ReadAccessories(savedOrder.WorkflowData);
        accessoryRows.Should().ContainSingle(row => row.Notes!.Contains("[CUSTOMER_RETURN_RESTOCKED]"));
        (await sale.Update(id, new(1, Status: "Delivered"), default)).Should().BeOfType<OkObjectResult>();
        db.ChangeTracker.Clear();
        instruments = await db.Instruments.OrderBy(i => i.InstrumentId).ToListAsync();
        instruments[0].Status.Should().Be("PendingDisposal");
        instruments[0].LocationId.Should().Be(7);
        instruments[1].Status.Should().Be("Sold");
    }

    [Fact]
    public void OnSiteLiquidationBlocksCompletionUntilStoredAndSurplusReturned()
    {
        const string pending = "[ON_SITE_REPAIR:{\"status\":\"Approved\",\"repairResult\":\"Unrepairable\",\"hasSurplusParts\":true,\"sparePartsReturned\":false}:ON_SITE_REPAIR]";
        DispatchOrderCompletionPolicy.HasBlockingAfterSales(pending).Should().BeTrue();
        var stored = pending.Replace("\"sparePartsReturned\":false", "\"sparePartsReturned\":false,\"liquidationStoredAt\":\"2026-11-25T00:00:00Z\"");
        DispatchOrderCompletionPolicy.HasBlockingAfterSales(stored).Should().BeTrue();
        DispatchOrderCompletionPolicy.HasBlockingAfterSales(stored.Replace("\"sparePartsReturned\":false", "\"sparePartsReturned\":true")).Should().BeFalse();
    }

    private static async Task<long> SeedAfterSales(PianoBeautyDbContext db)
    {
        var id = await SeedDispatch(db, "Returning", "New", "Repaired");
        db.Users.AddRange(
            new User
            {
                UserId = 2,
                Username = "store",
                FullName = "Store",
                PasswordHash = "test",
                IsActive = true,
                Role = new Role { RoleId = 1002, RoleCode = "WAREHOUSE_STAFF", RoleName = "Staff" }
            },
            new User
            {
                UserId = 3,
                Username = "sale",
                FullName = "Sale",
                PasswordHash = "test",
                IsActive = true,
                Role = new Role { RoleId = 1003, RoleCode = "SALE_STAFF", RoleName = "Sales" }
            });
        (await db.WarehouseLocations.SingleAsync()).LocationType = "INSTRUMENT";
        db.WarehouseLocations.Add(new WarehouseLocation
        {
            LocationId = 2,
            LocationCode = "PK-1",
            LocationName = "Accessories",
            LocationType = "ACCESSORY",
            IsActive = true
        });
        foreach (var locationId in new long[] { 3, 4, 5, 6 })
            db.WarehouseLocations.Add(new WarehouseLocation
            {
                LocationId = locationId,
                LocationCode = $"EMPTY-{locationId}",
                LocationType = "INSTRUMENT",
                IsActive = true
            });
        var dispatch = await db.DispatchOrders
            .Include(d => d.OutboundOrder)
            .ThenInclude(o => o.Items)
            .SingleAsync();
        var accessory = new Accessory { AccessoryCode = "ACC", AccessoryName = "Cover", StockQuantity = 2, Unit = "Cái" };
        var handover = new OrderHandover
        {
            HandoverCode = "BG-AFTER",
            CustomerName = "Customer",
            SaleStaffId = 3,
            OutboundOrderId = dispatch.OutboundOrderId,
            Status = "RETURNED",
            Items = [new() { Accessory = accessory, Quantity = 2, Notes = "[OUTBOUND_PICKING:status=pass;available=2]" }]
        };
        db.OrderHandovers.Add(handover);
        await Save(db);
        var data = new JsonObject
        {
            ["status"] = "ReturnRequested",
            ["reason"] = "Customer returned",
            ["instrumentIds"] = new JsonArray(dispatch.OutboundOrder.Items
                .Select(i => (JsonNode?)JsonValue.Create(i.InstrumentId))
                .ToArray()),
            ["accessoryItems"] = new JsonArray(new JsonObject { ["orderHandoverItemId"] = handover.Items.Single().OrderHandoverItemId, ["quantity"] = 2 })
        };
        dispatch.OutboundOrder.WorkflowData = $"[DIRECT_RETURN:{data.ToJsonString()}:DIRECT_RETURN]";
        await Save(db);
        return id;
    }

    private static AssignDispatchReturnDto ReturnAssignment(int revision) => new(revision, 1, 0,
        [new(1, "Store", 3), new(2, "Store", 4)], 2);

    [Fact]
    public async Task ReturnAssignmentRejectsDuplicateOccupiedAndReservedCellsWithoutChangingOrder()
    {
        await using var db = Database();
        var id = await SeedAfterSales(db);
        var sale = As(DispatchControllerFactory.Create(db, new Actor(3)), "SALE_STAFF");
        (await sale.ConfirmReturnArrival(id, new(0), default)).Should().BeOfType<OkObjectResult>();
        var owner = As(DispatchControllerFactory.Create(db, new Actor(1)), "BUSINESS_OWNER");
        (await owner.AssignReturnedRepair(id, new(1, 1, 3, WarehouseStaffId: 2), default)).Should().BeOfType<BadRequestObjectResult>();
        db.Instruments.Add(new Instrument
        {
            InventoryNumber = "BLOCKER",
            ModelId = 1,
            InstrumentTypeId = 1,
            Condition = "Unrepairable",
            Status = "PendingDisposal",
            LocationId = 3
        });
        await Save(db);
        (await owner.AssignReturnedRepair(id, ReturnAssignment(1), default)).Should().BeOfType<ConflictObjectResult>();
        (await db.DispatchOrders.SingleAsync()).Revision.Should().Be(1);
        db.Instruments.Remove(await db.Instruments.SingleAsync(i => i.InventoryNumber == "BLOCKER"));
        db.ReceivingRecords.Add(new ReceivingRecord
        {
            ReceivingCode = "RESERVED",
            Status = "Draft",
            CreatedBy = 1,
            Instruments = [new() { LocationId = 3, ModelId = 1, InstrumentTypeId = 1, Condition = "New", InspectionResult = "Pending" }]
        });
        await Save(db);
        (await owner.AssignReturnedRepair(id, ReturnAssignment(1), default)).Should().BeOfType<ConflictObjectResult>();
        (await db.RepairOrders.CountAsync()).Should().Be(0);
        var options = await new WarehouseLocationRepository(db).GetWithCountAsync();
        options.Single(o => o.Location.LocationId == 3).InstrumentCount.Should().Be(1);
        var receipt = await db.ReceivingRecords.SingleAsync(r => r.ReceivingCode == "RESERVED");
        receipt.Status = "Cancelled";
        await Save(db);
        (await owner.AssignReturnedRepair(id, ReturnAssignment(1), default)).Should().BeOfType<OkObjectResult>();
    }

    [Fact]
    public async Task AfterSalesReturnRequiresSalesArrivalOwnerAssignmentRepairThenAssignedStaffStorage()
    {
        await using var db = Database();
        var id = await SeedAfterSales(db);
        var owner = As(DispatchControllerFactory.Create(db, new Actor(1)), "BUSINESS_OWNER");
        (await owner.AssignReturnedRepair(id, new(0, 1, 1), default)).Should().BeOfType<ConflictObjectResult>();
        var wrongRole = As(DispatchControllerFactory.Create(db, new Actor(2)), "WAREHOUSE_STAFF");
        (await wrongRole.ConfirmReturnArrival(id, new(0), default)).Should().BeOfType<ForbidResult>();
        var sale = As(DispatchControllerFactory.Create(db, new Actor(3)), "SALE_STAFF");
        (await sale.ConfirmReturnArrival(id, new(0), default)).Should().BeOfType<OkObjectResult>();
        (await sale.AssignReturnedRepair(id, ReturnAssignment(1), default)).Should().BeOfType<ForbidResult>();
        (await owner.AssignReturnedRepair(id, ReturnAssignment(1) with
        {
            WarehouseStaffId = 0
        }, default)).Should().BeOfType<BadRequestObjectResult>();
        (await owner.AssignReturnedRepair(id, ReturnAssignment(1) with
        {
            WarehouseStaffId = 3
        }, default)).Should().BeOfType<BadRequestObjectResult>();
        (await owner.AssignReturnedRepair(id, ReturnAssignment(1), default)).Should().BeOfType<OkObjectResult>();
        (await owner.AssignReturnedRepair(id, ReturnAssignment(1), default)).Should().BeOfType<ConflictObjectResult>();

        db.ChangeTracker.Clear();
        var assignedDispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).SingleAsync();
        var assignedReturn = DispatchOrderCompletionPolicy.ReadSection(assignedDispatch.OutboundOrder.WorkflowData, "DIRECT_RETURN")!;
        assignedReturn["warehouseStaffId"]!.GetValue<long>().Should().Be(2);
        assignedReturn["warehouseStaffName"]!.ToString().Should().Be("Store");
        var tasks = await db.RepairOrders.OrderBy(r => r.RepairOrderId).ToListAsync();
        tasks.Should().HaveCount(2);
        tasks.Should().OnlyContain(t => t.TechnicianId == 1 && t.Status == "PENDING");
        (await db.Instruments.ToListAsync()).Should().OnlyContain(i => i.Condition == "Used" && i.Status == "Under-repair");
        var items = tasks
            .Select(t => new DispatchReturnInspectionDto(t.InstrumentId, "Store", t.InstrumentId + 4))
            .ToList();
        var accessoryId = await db.OrderHandoverItems.Select(i => i.OrderHandoverItemId).SingleAsync();
        var storage = new StoreDispatchReturnDto(2, items, [new(accessoryId, 2)]);
        (await As(DispatchControllerFactory.Create(db, new Actor(3)), "WAREHOUSE_STAFF")
            .StoreReturnedRepair(id, storage, default)).Should().BeOfType<ForbidResult>();
        (await wrongRole.StoreReturnedRepair(id, storage, default)).Should().BeOfType<ConflictObjectResult>();
        foreach (var task in tasks)
        {
            var currentTask = await db.RepairOrders.SingleAsync(r => r.RepairOrderId == task.RepairOrderId);
            currentTask.Status = "PENDING_QA";
            await Save(db);
            var handler = new CompleteRepairCommandHandler(
                new RepairOrderRepository(db),
                new InstrumentRepository(db),
                new RepairDetailRepository(db),
                    new OutboundOrderRepository(db),
                    new OrderHandoverRepository(db));
            (await handler.Handle(new(task.RepairOrderId, new CompleteRepairDto { Notes = "KTV completed repair" }), default)).IsSuccess.Should().BeTrue();
        }
        (await db.Instruments.ToListAsync()).Should().OnlyContain(i => i.Status == "PendingStorage" && !InventoryLifecycle.CanIssue(i));
        var duplicateStorage = new StoreDispatchReturnDto(
            2,
            tasks
                .Select(t => new DispatchReturnInspectionDto(t.InstrumentId, "Store", 5))
                .ToList(),
                [new(accessoryId, 2)]);
        (await wrongRole.StoreReturnedRepair(id, duplicateStorage, default)).Should().BeOfType<BadRequestObjectResult>();
        var occupiedStorage = new StoreDispatchReturnDto(
            2,
            tasks
                .Select(t => new DispatchReturnInspectionDto(t.InstrumentId, "Store", t.InstrumentId + 2))
                .ToList(),
                [new(accessoryId, 2)]);
        (await wrongRole.StoreReturnedRepair(id, occupiedStorage, default)).Should().BeOfType<ConflictObjectResult>();
        var invalidStorage = new StoreDispatchReturnDto(
            2,
            tasks
                .Select(t => new DispatchReturnInspectionDto(t.InstrumentId, "Store", 999))
                .ToList(),
                [new(accessoryId, 2)]);
        (await wrongRole.StoreReturnedRepair(id, invalidStorage, default)).Should().BeOfType<BadRequestObjectResult>();
        (await wrongRole.StoreReturnedRepair(id, storage, default)).Should().BeOfType<OkObjectResult>();
        (await wrongRole.StoreReturnedRepair(id, storage, default)).Should().BeOfType<ConflictObjectResult>();
        db.ChangeTracker.Clear();
        var dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).SingleAsync();
        dispatch.Status.Should().Be("Returned");
        dispatch.PaymentStatus.Should().Be("Unpaid");
        DispatchOrderCompletionPolicy.ReadSection(dispatch.OutboundOrder.WorkflowData, "DIRECT_RETURN")!["status"]!.ToString().Should().Be("Completed");
        (await db.Instruments.ToListAsync()).Should().OnlyContain(i => i.Status == "Available" && i.Condition == "Repaired" && i.LocationId == i.InstrumentId + 4);
        (await db.Accessories.SingleAsync()).StockQuantity.Should().Be(4);
        (await db.InventoryTransactions.CountAsync(t => t.TransactionType == "ReturnStored")).Should().Be(2);
    }

    [Fact]
    public async Task AfterSalesStaffCanConfirmInstrumentsAlreadyMovedToTheSameLiquidationArea()
    {
        await using var db = Database();
        var id = await SeedAfterSales(db);
        db.WarehouseLocations.Add(new WarehouseLocation
        {
            LocationId = 7,
            LocationCode = "TL-TEST",
            Zone = "Khu vực Đàn thanh lý",
            IsActive = true
        });
        await Save(db);
        var sale = As(DispatchControllerFactory.Create(db, new Actor(3)), "SALE_STAFF");
        (await sale.ConfirmReturnArrival(id, new(0), default)).Should().BeOfType<OkObjectResult>();
        var owner = As(DispatchControllerFactory.Create(db, new Actor(1)), "BUSINESS_OWNER");
        (await owner.AssignReturnedRepair(id, ReturnAssignment(1), default)).Should().BeOfType<OkObjectResult>();

        var repairOwner = As(BusinessInventoryControllerFactory.Create(db, new Actor(1)), "BUSINESS_OWNER");
        var tasks = await db.RepairOrders.OrderBy(r => r.RepairOrderId).ToListAsync();
        foreach (var task in tasks)
        {
            task.Status = "PENDING_REVIEW";
            await Save(db);
            (await repairOwner.ReviewUnrepairableOrder(task.RepairOrderId, new(true), default)).Should().BeOfType<OkResult>();
        }
        (await db.Instruments.ToListAsync()).Should().OnlyContain(i => i.LocationId == 7 && i.Status == "PendingStorage");

        var accessoryId = await db.OrderHandoverItems.Select(i => i.OrderHandoverItemId).SingleAsync();
        var items = tasks
            .Select(t => new DispatchReturnInspectionDto(t.InstrumentId, "Store", 7))
            .ToList();
        var staff = As(DispatchControllerFactory.Create(db, new Actor(2)), "WAREHOUSE_STAFF");
        (await staff.StoreReturnedRepair(id, new(2, items, [new(accessoryId, 2)]), default)).Should().BeOfType<OkObjectResult>();
        (await db.Instruments.ToListAsync()).Should().OnlyContain(i => i.LocationId == 7 && i.Status == "PendingDisposal");
        (await db.InventoryTransactions.CountAsync(t => t.TransactionType == "RepairLiquidationTransfer")).Should().Be(2);
        (await db.InventoryTransactions.CountAsync(t => t.TransactionType == "ReturnStored")).Should().Be(0);
    }

    [Fact]
    public async Task ReturnProgressAllowsOwnerAndAssignedStaffButDeniesSales()
    {
        await using var db = Database();
        var id = await SeedAfterSales(db);
        var sale = As(DispatchControllerFactory.Create(db, new Actor(3)), "SALE_STAFF");
        (await sale.ConfirmReturnArrival(id, new(0), default)).Should().BeOfType<OkObjectResult>();
        var owner = As(DispatchControllerFactory.Create(db, new Actor(1)), "BUSINESS_OWNER");
        (await owner.AssignReturnedRepair(id, ReturnAssignment(1), default)).Should().BeOfType<OkObjectResult>();
        (await sale.GetReturnTasks(id, default)).Should().BeOfType<ForbidResult>();
        (await As(DispatchControllerFactory.Create(db, new Actor(2)), "WAREHOUSE_STAFF")
            .GetReturnTasks(id, default)).Should().BeOfType<OkObjectResult>();
        (await As(DispatchControllerFactory.Create(db, new Actor(2)), "SALE_STAFF")
            .GetReturnTasks(id, default)).Should().BeOfType<ForbidResult>();
        (await As(DispatchControllerFactory.Create(db, new Actor(3)), "WAREHOUSE_STAFF")
            .GetReturnTasks(id, default)).Should().BeOfType<ForbidResult>();
        (await sale.StoreReturnedRepair(id, new(2, []), default)).Should().BeOfType<ForbidResult>();
    }

    [Fact]
    public async Task OwnerReceivesEveryTechnicianReportAndNotesAfterStorage()
    {
        await using var db = Database();
        var id = await SeedAfterSales(db);
        var sale = As(DispatchControllerFactory.Create(db, new Actor(3)), "SALE_STAFF");
        await sale.ConfirmReturnArrival(id, new(0), default);
        var owner = As(DispatchControllerFactory.Create(db, new Actor(1)), "BUSINESS_OWNER");
        await owner.AssignReturnedRepair(id, ReturnAssignment(1), default);
        var task = await db.RepairOrders.OrderBy(r => r.RepairOrderId).FirstAsync();
        task.Notes += "\nCompletion note from technician";
        db.RepairDetails.AddRange(
            new RepairDetail
            {
                RepairOrderId = task.RepairOrderId,
                RepairType = "Inspection",
                Status = "COMPLETED",
                Description = "Initial report",
                Notes = "First technician note"
            },
            new RepairDetail
            {
                RepairOrderId = task.RepairOrderId,
                RepairType = "Repair",
                Status = "COMPLETED",
                Description = "Final report",
                Notes = "Final technician note\nSecond line"
            });
        var dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).SingleAsync();
        var data = DispatchOrderCompletionPolicy.ReadSection(dispatch.OutboundOrder.WorkflowData, "DIRECT_RETURN")!;
        data["status"] = "Completed";
        dispatch.OutboundOrder.WorkflowData = $"[DIRECT_RETURN:{data.ToJsonString()}:DIRECT_RETURN]";
        await Save(db);
        var response = (OkObjectResult)await owner.GetReturnTasks(id, default);
        var json = System.Text.Json.JsonSerializer.Serialize(response.Value);
        json.Should().Contain("Initial report").And.Contain("First technician note")
            .And.Contain("Final report").And.Contain("Final technician note")
            .And.Contain("Completion note from technician");
    }

    [Fact]
    public async Task SalesDispatchSummaryOmitsInternalInspectionReportsAndRawRemarks()
    {
        await using var db = Database();
        await SeedAfterSales(db);
        var dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).SingleAsync();
        var data = DispatchOrderCompletionPolicy.ReadSection(dispatch.OutboundOrder.WorkflowData, "DIRECT_RETURN")!;
        data["notes"] = "PRIVATE-RETURN-NOTE";
        data["inspectionResults"] = new JsonArray(new JsonObject { ["notes"] = "PRIVATE-INSPECTION" });
        var onsite = new JsonObject
        {
            ["status"] = "Approved",
            ["issueDescription"] = "Customer issue",
            ["repairResult"] = "Repaired",
            ["reportNotes"] = "PRIVATE-ONSITE-NOTE",
            ["instrumentReports"] = new JsonArray(new JsonObject { ["reportNotes"] = "PRIVATE-SERIAL-NOTE" })
        };
        dispatch.OutboundOrder.WorkflowData = $"[DIRECT_RETURN:{data.ToJsonString()}:DIRECT_RETURN]\n[ON_SITE_REPAIR:{onsite.ToJsonString()}:ON_SITE_REPAIR]";
        await Save(db);
        var sale = As(DispatchControllerFactory.Create(db, new Actor(3)), "SALE_STAFF");
        var saleResponse = (OkObjectResult)await sale.GetAll(default);
        var saleJson = System.Text.Json.JsonSerializer.Serialize(saleResponse.Value);
        saleJson.Should().Contain("Customer issue").And.Contain("Repaired").And.NotContain("PRIVATE-");
        var owner = As(DispatchControllerFactory.Create(db, new Actor(1)), "BUSINESS_OWNER");
        var ownerResponse = (OkObjectResult)await owner.GetAll(default);
        System.Text.Json.JsonSerializer.Serialize(ownerResponse.Value).Should().Contain("PRIVATE-RETURN-NOTE").And.Contain("PRIVATE-ONSITE-NOTE");
    }

    [Theory]
    [InlineData("SALE_STAFF")]
    [InlineData("SALE")]
    public async Task SalesRequestsOnSiteRepairAndOnlySalesCanAssignTechnician(string salesRole)
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "Delivering");
        var dispatch = await db.DispatchOrders
            .Include(d => d.OutboundOrder)
            .ThenInclude(o => o.Items)
            .SingleAsync();
        dispatch.OutboundOrder.WorkflowData = $"[DELIVERY_INFO:{{\"customerReceivedAt\":\"{DateTime.UtcNow:O}\"}}:DELIVERY_INFO]";
        await Save(db);
        var itemId = dispatch.OutboundOrder.Items.Single().InstrumentId;
        var request = new JsonObject
        {
            ["status"] = "Requested",
            ["issueDescription"] = "Stuck key",
            ["instrumentIds"] = new JsonArray(JsonValue.Create(itemId))
        };
        var sale = As(DispatchControllerFactory.Create(db, new Actor(1)), salesRole);
        (await sale.Update(id, new(0, OnSiteRepair: request.ToJsonString()), default)).Should().BeOfType<OkObjectResult>();
        request["status"] = "Assigned";
        request["staffId"] = 1;
        foreach (var role in new[] { "BUSINESS_OWNER", "ADMIN", "WAREHOUSE_STAFF", "TECHNICIAN" })
        {
            var other = As(DispatchControllerFactory.Create(db, new Actor(1)), role);
            (await other.Update(id, new(1, OnSiteRepair: request.ToJsonString()), default)).Should().BeOfType<ForbidResult>();
        }
        var summary = (OkObjectResult)await sale.GetAll(default);
        var response = System.Text.Json.Nodes.JsonNode.Parse(System.Text.Json.JsonSerializer.Serialize(summary.Value))!.AsArray();
        var visibleRequest = JsonNode.Parse(response.Single()!["OnSiteRepair"]!.GetValue<string>())!.AsObject();
        visibleRequest["instrumentIds"].Should().NotBeNull();
        visibleRequest["status"] = "Assigned";
        visibleRequest["staffId"] = 1;
        (await sale.Update(id, new(1, OnSiteRepair: visibleRequest.ToJsonString()), default)).Should().BeOfType<OkObjectResult>();
        db.ChangeTracker.Clear();
        var data = DispatchOrderCompletionPolicy.ReadSection((await db.OutboundOrders.SingleAsync()).WorkflowData, "ON_SITE_REPAIR");
        data!["status"]!.ToString().Should().Be("Assigned");
        data["staffName"]!.ToString().Should().Be("Tech");
    }

    [Fact]
    public async Task DispatchAndCompletionDoNotRequirePayment()
    {
        await using var db = Database();
        var id = await SeedDispatch(db);
        var sale = As(DispatchControllerFactory.Create(db, new Actor(1)), "SALE_STAFF");
        (await sale.Update(id, new(0, Status: "Delivering", DeliveryInfo: "{\"recipientName\":\"Customer\"}"), default))
            .Should().BeOfType<OkObjectResult>();
        (await sale.Update(
            id,
            new(1, DeliveryInfo: $"{{\"recipientName\":\"Customer\",\"customerReceivedAt\":\"{DateTime.UtcNow:O}\"}}"),
            default))
            .Should().BeOfType<OkObjectResult>();
        (await sale.Update(id, new(2, Status: "Delivered"), default)).Should().BeOfType<OkObjectResult>();
        db.ChangeTracker.Clear();
        var dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).SingleAsync();
        dispatch.PaymentStatus.Should().Be("Unpaid");
        dispatch.Status.Should().Be("Delivered");
        dispatch.OutboundOrder.Status.Should().Be("Completed");
    }

    [Theory]
    [InlineData("Unpaid", false, 1)]
    [InlineData("Paid", false, 1)]
    [InlineData("Unpaid", true, 0)]
    public async Task AutoCompletionIgnoresPaymentButWaitsForOwnerAssignment(string paymentStatus, bool waitingForOwner, int expected)
    {
        await using var db = Database();
        await SeedDispatch(db, "Delivering");
        var dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).SingleAsync();
        dispatch.PaymentStatus = paymentStatus;
        dispatch.OutboundOrder.WorkflowData = $"[DELIVERY_INFO:{{\"customerReceivedAt\":\"{DateTime.UtcNow.AddDays(-8):O}\"}}:DELIVERY_INFO]"
            + (waitingForOwner ? "[ON_SITE_REPAIR:{\"status\":\"Requested\"}:ON_SITE_REPAIR]" : "");
        await Save(db);
        (await DispatchOrderAutoCompletionService.CompleteDueOrdersAsync(db, DateTime.UtcNow, default)).Should().Be(expected);
        (await db.DispatchOrders.AsNoTracking().SingleAsync()).Status.Should().Be(waitingForOwner ? "Delivering" : "Delivered");
    }

    [Fact]
    public async Task AutoCompletionWaitsForSevenDaysAfterCustomerReceipt()
    {
        await using var db = Database();
        await SeedDispatch(db, "Delivering");
        var now = DateTime.UtcNow;
        var dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).SingleAsync();
        dispatch.PaymentStatus = "Unpaid";
        dispatch.OutboundOrder.WorkflowData = $"[DELIVERY_INFO:{{\"customerReceivedAt\":\"{now.AddDays(-7).AddSeconds(1):O}\"}}:DELIVERY_INFO]";
        await Save(db);

        (await DispatchOrderAutoCompletionService.CompleteDueOrdersAsync(db, now, default)).Should().Be(0);
        (await DispatchOrderAutoCompletionService.CompleteDueOrdersAsync(db, now.AddSeconds(1), default)).Should().Be(1);
        db.ChangeTracker.Clear();
        dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder).SingleAsync();
        dispatch.Status.Should().Be("Delivered");
        dispatch.OutboundOrder.Status.Should().Be("Completed");
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task CompletionSetsWarrantyOnlyForInstrumentsStillWithCustomer(bool automatic)
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "Returned", "New", "New", "New");
        var now = DateTime.UtcNow;
        var dispatch = await db.DispatchOrders
            .Include(d => d.OutboundOrder)
            .ThenInclude(o => o.Items)
                .ThenInclude(i => i.Instrument)
                .SingleAsync();
        dispatch.OutboundOrder.WorkflowData = $"[DELIVERY_INFO:{{\"customerReceivedAt\":\"{now.AddDays(-8):O}\"}}:DELIVERY_INFO]"
            + "[DIRECT_RETURN:{\"status\":\"Completed\",\"isPartial\":true,\"previousDispatchStatus\":\"Delivering\"}:DIRECT_RETURN]";
        var returned = dispatch.OutboundOrder.Items.OrderBy(i => i.InstrumentId).Last();
        returned.Notes = "[CUSTOMER_RETURN_RECEIVED]";
        returned.Instrument.Status = "Available";
        await Save(db);

        if (automatic)
            (await DispatchOrderAutoCompletionService.CompleteDueOrdersAsync(db, now, default)).Should().Be(1);
        else
            (await As(DispatchControllerFactory.Create(db, new Actor(1)), "SALE_STAFF")
                .Update(id, new(0, Status: "Delivered"), default)).Should().BeOfType<OkObjectResult>();

        db.ChangeTracker.Clear();
        var instruments = await db.Instruments.OrderBy(i => i.InstrumentId).ToListAsync();
        instruments[0].WarrantyExpirationDate.Should().Be(DateOnly.FromDateTime(now).AddYears(2));
        instruments[1].WarrantyExpirationDate.Should().Be(DateOnly.FromDateTime(now).AddYears(2));
        instruments[2].WarrantyExpirationDate.Should().BeNull();
        (await db.OutboundOrders.SingleAsync()).Status.Should().Be("Completed");
    }

    [Fact]
    public async Task PartialReturnCannotCompleteUntilReturnedInstrumentsAreStored()
    {
        await using var db = Database();
        var id = await SeedDispatch(db, "Returned", "New", "New");
        var dispatch = await db.DispatchOrders
            .Include(d => d.OutboundOrder)
            .ThenInclude(o => o.Items)
            .SingleAsync();
        dispatch.OutboundOrder.WorkflowData = $"[DELIVERY_INFO:{{\"customerReceivedAt\":\"{DateTime.UtcNow.AddDays(-8):O}\"}}:DELIVERY_INFO]"
            + "[DIRECT_RETURN:{\"status\":\"RepairAssigned\",\"isPartial\":true,\"previousDispatchStatus\":\"Delivering\"}:DIRECT_RETURN]";
        dispatch.OutboundOrder.Items.First().Notes = "[CUSTOMER_RETURN_RECEIVED]";
        await Save(db);
        (await DispatchOrderAutoCompletionService.CompleteDueOrdersAsync(db, DateTime.UtcNow, default)).Should().Be(0);
        (await As(DispatchControllerFactory.Create(db, new Actor(1)), "SALE_STAFF")
            .Update(id, new(0, Status: "Delivered"), default)).Should().BeOfType<ConflictObjectResult>();
        (await db.Instruments.ToListAsync()).Should().OnlyContain(item => item.WarrantyExpirationDate == null);
    }
}
