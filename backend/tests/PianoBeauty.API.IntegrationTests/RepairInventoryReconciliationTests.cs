using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Controllers;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Repairs.Commands;
using PianoBeauty.Application.Features.Repairs.DTOs;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.Infrastructure.Persistence.Repositories;

namespace PianoBeauty.API.IntegrationTests;

public partial class BusinessOperationsTests
{
    [Theory]
    [InlineData(90, 409)]
    [InlineData(85, 200)]
    public async Task RepairReportsShareAvailableStock(int firstQuantity, int expectedStatus)
    {
        await using var db = Database();
        await SeedRepairInventory(db);
        (await db.SpareParts.SingleAsync()).StockQuantity = 90;
        (await db.RepairOrders.SingleAsync()).Status = "INSPECTING";
        db.RepairOrders.Add(new RepairOrder { RepairOrderId = 2, TechnicianId = 2, Status = "INSPECTING", InstrumentId = 2 });
        await Save(db);
        var first = As(RepairControllerFactory.Create(db, new Actor(1)), "REPAIR_TECHNICIAN");
        var second = As(RepairControllerFactory.Create(db, new Actor(2)), "REPAIR_TECHNICIAN");
        (await first.SubmitRepairableReport(1, new("First", null, [new(1, firstQuantity)]), default))
            .Should().BeOfType<OkObjectResult>();
        (await second.SubmitRepairableReport(2, new("Second", null, [new(1, 5)]), default))
            .Should().BeAssignableTo<ObjectResult>().Which.StatusCode.Should().Be(expectedStatus);
        (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(90);
        if (expectedStatus == 409)
        {
            (await db.RepairOrders.FindAsync(2L))!.Status.Should().Be("INSPECTING");
            (await db.SparePartIssues.SingleAsync()).Status = SparePartIssue.Cancelled;
            await Save(db);
            (await second.SubmitRepairableReport(2, new("Retry", null, [new(1, 5)]), default))
                .Should().BeOfType<OkObjectResult>();
        }
    }

    private static async Task SeedRepairInventory(PianoBeautyDbContext db)
    {
        await Seed(db);
        var part = new SparePart { SparePartId = 1, PartCode = "PIANO-PART", PartName = "Part", Unit = "Cái", StockQuantity = 7, LocationId = 1 };
        var instrument = new Instrument { InstrumentId = 1, ModelId = 1, InstrumentTypeId = 1, InventoryNumber = "REPAIR-STOCK", Condition = "Used", Status = "Out-for-repair", PurchasePrice = 100, CurrentCostPrice = 100 };
        var order = new RepairOrder { RepairOrderId = 1, Instrument = instrument, TechnicianId = 1, Status = "APPROVED" };
        var detail = new RepairDetail { RepairDetailId = 1, RepairOrder = order, Description = "Current repair", Status = "APPROVED" };
        db.AddRange(
            part,
            new RepairPart { RepairPartId = 1, RepairDetail = detail, SparePartId = 1, PartName = "Part", Quantity = 2 },
            new SparePartLot { SparePartLotId = 1, SparePartId = 1, ContainerName = "Same box name", UnitCost = 10, ReceivedQuantity = 5, RemainingQuantity = 5, LocationId = 1 },
            new SparePartLot { SparePartLotId = 2, SparePartId = 1, ContainerName = "Same box name", UnitCost = 20, ReceivedQuantity = 2, RemainingQuantity = 2, LocationId = 1 });
        await Save(db);
    }

    [Theory]
    [InlineData("ELECTRIC UPRIGHT PIANO", "Digital Piano", "WORK_ELECTRIC", false)]
    [InlineData("Digital Piano CA93", "Electric Piano", "WORK_ELECTRIC", false)]
    [InlineData("AP200", "DIGITAL PIANO", "WORK_ELECTRIC", false)]
    [InlineData("DIGITAL UPRIGHT PIANO", "Piano", "WORK_ELECTRIC", false)]
    [InlineData("UPRIGHT PIANO", "Piano", "WORK_ACOUSTIC", false)]
    [InlineData("CLP", "Electric Piano", "WORK_ELECTRIC", true)]
    [InlineData("U3", "Upright Piano", "WORK_ACOUSTIC", false)]
    public async Task WorkshopLocationFollowsInspectionAndReturnsToAnAvailableStorageSlot(
        string modelName,
            string typeName,
            string workspaceCode,
            bool originalSlotIsOccupied)
    {
        await using var db = Database();
        await SeedRepairInventory(db);
        (await db.InstrumentModels.SingleAsync()).ModelName = modelName;
        (await db.InstrumentTypes.SingleAsync()).TypeName = typeName;
        var instrument = await db.Instruments.SingleAsync();
        instrument.LocationId = 1;
        var order = await db.RepairOrders.SingleAsync();
        order.Status = "PENDING";
        await Save(db);

        var repairs = new RepairOrderRepository(db, new Actor(1));
        order.Status = "INSPECTING";
        await repairs.UpdateAsync(order);
        var workspace = await db.WarehouseLocations.SingleAsync(l => l.LocationCode == workspaceCode);
        instrument.LocationId.Should().Be(workspace.LocationId);
        workspace.LocationType.Should().Be(WarehouseLocation.RepairWorkspaceType);
        (await db.InventoryTransactions.SingleAsync()).FromLocationId.Should().Be(1);
        var locations = new WarehouseLocationRepository(db);
        var inventory = new InstrumentRepository(db);
        (await locations.GetInstrumentHoldsAsync())[1].Reason.Should().Be("REPAIR");
        (await inventory.GetOccupiedLocationIdsAsync([1L])).Should().Contain(1L);
        (await inventory.GetOccupiedLocationIdsAsync([1L], instrument.InstrumentId)).Should().BeEmpty();

        order.Status = "PENDING_QA";
        await repairs.UpdateAsync(order);
        instrument.LocationId.Should().Be(workspace.LocationId);
        order.Status = "INSPECTING";
        await repairs.UpdateAsync(order);
        (await db.InventoryTransactions.CountAsync()).Should().Be(1);

        if (originalSlotIsOccupied)
        {
            db.Instruments.Add(new Instrument
            {
                InventoryNumber = "NOW-IN-OLD-SLOT",
                ModelId = 1,
                InstrumentTypeId = 1,
                LocationId = 1,
                Condition = "Used",
                Status = "Available"
            });
            await Save(db);
        }

        order.Status = "COMPLETED";
        await repairs.UpdateAndRecalculateCostAsync(order);
        instrument.LocationId.Should().Be(originalSlotIsOccupied ? null : 1L);
        instrument.Condition.Should().Be("Repaired");
        var movements = await db.InventoryTransactions
            .OrderBy(t => t.InventoryTransactionId)
            .ToListAsync();
        movements.Should().HaveCount(2);
        movements[1].FromLocationId.Should().Be(workspace.LocationId);
        movements[1].ToLocationId.Should().Be(instrument.LocationId);
        (await locations.GetInstrumentHoldsAsync()).Should().BeEmpty();
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task ApprovingUnrepairableMovesInstrumentToLiquidationAsTheAssignedTechnician(bool hasLiquidationLocation)
    {
        await using var db = Database();
        await SeedRepairInventory(db);
        var instrument = await db.Instruments.SingleAsync();
        var order = await db.RepairOrders.SingleAsync();
        instrument.LocationId = 1;
        order.Status = "PENDING";
        db.Users.Add(new User { UserId = 2, RoleId = 1001, Username = "owner", FullName = "Owner", IsActive = true, PasswordHash = "test" });
        db.WarehouseLocations.Add(new WarehouseLocation
        {
            LocationId = 2,
            LocationCode = "LIQ-TEST",
            Zone = "Khu vực Đàn thanh lý",
            Description = "[cat:LIQUIDATION]",
            IsActive = hasLiquidationLocation
        });
        await Save(db);
        order.Status = "INSPECTING";
        await new RepairOrderRepository(db).UpdateAsync(order);
        var workspaceId = instrument.LocationId;
        order.Status = "PENDING_REVIEW";
        await Save(db);

        var tech = As(BusinessInventoryControllerFactory.Create(db, new Actor(1)), "REPAIR_TECHNICIAN");
        (await tech.Assessment(new(1, 1, true, 0, "Không thể sửa"), default)).Should().BeOfType<OkResult>();
        var owner = As(BusinessInventoryControllerFactory.Create(db, new Actor(2)), "BUSINESS_OWNER");
        var result = await owner.ReviewUnrepairableOrder(1, new(true), default);
        db.ChangeTracker.Clear();
        var assessment = await db.InstrumentAssessments.SingleAsync();
        var actualInstrument = await db.Instruments.SingleAsync();
        var actualOrder = await db.RepairOrders.SingleAsync();
        var moves = await db.InventoryTransactions
            .OrderBy(t => t.InventoryTransactionId)
            .ToListAsync();
        if (!hasLiquidationLocation)
        {
            result.Should().BeOfType<ConflictObjectResult>();
            assessment.Status.Should().Be("Pending");
            actualOrder.Status.Should().Be("PENDING_REVIEW");
            actualInstrument.LocationId.Should().Be(workspaceId);
            moves.Should().HaveCount(1);
            return;
        }

        result.Should().BeOfType<OkResult>();
        assessment.ReviewedBy.Should().Be(2);
        actualOrder.Status.Should().Be("UNREPAIRABLE");
        actualInstrument.Status.Should().Be("PendingDisposal");
        actualInstrument.LocationId.Should().Be(2);
        moves.Should().HaveCount(2);
        moves[1].TransactionType.Should().Be("RepairLiquidationTransfer");
        moves[1].FromLocationId.Should().Be(workspaceId);
        moves[1].ToLocationId.Should().Be(2);
        moves[1].PerformedBy.Should().Be(order.TechnicianId);
        (await new WarehouseLocationRepository(db).GetInstrumentHoldsAsync()).Should().BeEmpty();
        (await owner.ReviewUnrepairableOrder(1, new(true), default)).Should().BeOfType<ConflictObjectResult>();
        (await db.InstrumentAssessments.CountAsync()).Should().Be(1);
    }

    [Fact]
    public async Task PickedSlotIsHeldUntilDispatchOrRestockEvenWhenTheInstrumentHasNoLocation()
    {
        await using var db = Database();
        await SeedRepairInventory(db);
        (await db.RepairOrders.SingleAsync()).Status = "COMPLETED";
        var item = new OutboundOrderItem
        {
            InstrumentId = 1,
            FromLocationId = 1,
            Status = "pass",
            OutboundOrder = new OutboundOrder { OrderCode = "HOLD-TEST", Status = "Inspected", CreatedBy = 1 }
        };
        db.OutboundOrderItems.Add(item);
        await Save(db);

        var locations = new WarehouseLocationRepository(db);
        var inventory = new InstrumentRepository(db);
        (await locations.GetInstrumentHoldsAsync())[1].Reason.Should().Be("PICKING");
        (await inventory.GetOccupiedLocationIdsAsync([1L], excludeInstrumentId: 2)).Should().Contain(1L);
        (await inventory.GetOccupiedLocationIdsAsync([1L], excludeInstrumentId: 1)).Should().BeEmpty();

        item.WasIssued = true;
        item.OutboundOrder.Status = "PendingDispatch";
        await Save(db);
        (await locations.GetInstrumentHoldsAsync())[1].Reason.Should().Be("PICKING");
        item.OutboundOrder.Status = "Dispatched";
        await Save(db);
        (await locations.GetInstrumentHoldsAsync()).Should().BeEmpty();

        item.OutboundOrder.Status = "Cancelled";
        item.Status = "restock_pending";
        await Save(db);
        (await locations.GetInstrumentHoldsAsync())[1].Reason.Should().Be("RESTOCK");
        (await inventory.GetOccupiedLocationIdsAsync([1L])).Should().Contain(1L);

        item.Status = "restocked";
        (await db.Instruments.SingleAsync()).LocationId = 1;
        await Save(db);
        (await locations.GetInstrumentHoldsAsync()).Should().BeEmpty();
        (await inventory.GetOccupiedLocationIdsAsync([1L])).Should().Contain(1L);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ReworkOrdersCannotBeReportedOrApprovedAsUnrepairable(bool hasPendingAssessment)
    {
        await using var db = Database();
        await SeedRepairInventory(db);
        var order = await db.RepairOrders.SingleAsync();
        order.Status = "PENDING_QA";
        await Save(db);

        var tech = As(BusinessInventoryControllerFactory.Create(db, new Actor(1)), "REPAIR_TECHNICIAN");
        var assessment = new CreateInstrumentAssessmentDto(1, 1, true, 0, "Không thể sửa");
        if (hasPendingAssessment)
            (await tech.Assessment(assessment, default)).Should().BeOfType<OkResult>();

        var update = new UpdateRepairOrderCommandHandler(
            new RepairOrderRepository(db),
                new UserRepository(db),
                new RepairPartRepository(db),
            new RepairDetailRepository(db),
                new SparePartRepository(db),
                new InstrumentRepository(db));
        (await update.Handle(new(1, new()
        {
            TechnicianId = 1,
            Status = "INSPECTING"
        }), default)).IsSuccess.Should().BeTrue();
        (await update.Handle(new(1, new()
        {
            TechnicianId = 1,
            Status = "INSPECTING",
            Notes = "Kiểm tra lại"
        }), default)).IsSuccess.Should().BeTrue();

        var createReport = new CreateRepairDetailCommandHandler(new RepairOrderRepository(db), new RepairDetailRepository(db));
        var report = await createReport.Handle(new(new()
        {
            RepairOrderId = 1,
            RepairType = "Báo cáo không thể sửa chữa",
            Description = "Không thể sửa"
        }), default);
        report.StatusCode.Should().Be(409);
        (await tech.Assessment(assessment, default)).Should().BeOfType<ConflictObjectResult>();

        var owner = As(BusinessInventoryControllerFactory.Create(db, new Actor(1)), "BUSINESS_OWNER");
        (await owner.ReviewUnrepairableOrder(1, new(true), default)).Should().BeOfType<ConflictObjectResult>();
        db.ChangeTracker.Clear();
        (await db.InstrumentAssessments.CountAsync()).Should().Be(hasPendingAssessment ? 1 : 0);
        (await db.RepairDetails.CountAsync()).Should().Be(1);
        var rework = await db.RepairOrders.SingleAsync();
        rework.HasReworkRequest().Should().BeTrue();
        rework.Status.Should().Be("INSPECTING");
        (await db.Instruments.SingleAsync()).Condition.Should().Be("Used");
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task RepairableReportAdvancesWithoutOwnerReviewOrIssuingParts(bool needsParts)
    {
        await using var db = Database();
        await SeedRepairInventory(db);
        (await db.RepairOrders.SingleAsync()).Status = "INSPECTING";
        await Save(db);

        var input = new RepairableReportDto("Repairable", null, needsParts ? [new(1, 7)] : []);
        var otherTech = As(RepairControllerFactory.Create(db, new Actor(2)), "REPAIR_TECHNICIAN");
        (await otherTech.SubmitRepairableReport(1, input, default)).Should().BeOfType<ObjectResult>().Which.StatusCode.Should().Be(403);
        var tech = As(RepairControllerFactory.Create(db, new Actor(1)), "REPAIR_TECHNICIAN");
        (await tech.SubmitRepairableReport(1, new("Repairable", null, [new(99, 1)]), default)).Should().BeOfType<ObjectResult>().Which.StatusCode.Should().Be(400);
        (await tech.SubmitRepairableReport(1, new("Repairable", null, [new(1, 8)]), default)).Should().BeOfType<ObjectResult>().Which.StatusCode.Should().Be(400);
        (await tech.SubmitRepairableReport(1, new("Repairable", null, [new(1, 4), new(1, 4)]), default)).Should().BeOfType<ObjectResult>().Which.StatusCode.Should().Be(400);
        (await db.RepairOrders.SingleAsync()).Status.Should().Be("INSPECTING");
        (await db.RepairDetails.CountAsync()).Should().Be(1);

        (await tech.SubmitRepairableReport(1, input, default)).Should().BeOfType<OkObjectResult>();
        (await tech.SubmitRepairableReport(1, input, default)).Should().BeOfType<ObjectResult>().Which.StatusCode.Should().Be(409);
        var order = await db.RepairOrders.SingleAsync();
        var report = await db.RepairDetails.SingleAsync(d => d.RepairType == "REPAIRABLE");
        order.Status.Should().Be("APPROVED");
        order.IsMaterialsIssued.Should().BeFalse();
        report.Status.Should().Be("APPROVED");
        (await new RepairDetailRepository(db).GetLatestTypesAsync([1]))[1].Should().Be("REPAIRABLE");
        (await db.RepairParts
            .Where(p => p.RepairDetailId == report.RepairDetailId)
            .SumAsync(p => p.Quantity))
            .Should().Be(needsParts ? 7 : 0);
        (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(7);
        (await db.RepairMaterialAllocations.CountAsync()).Should().Be(0);
    }

    [Theory]
    [InlineData("Báo cáo kiểm định", true)]
    [InlineData("INSPECTION_PASS", false)]
    [InlineData("MATERIAL_SUPPLEMENT", false)]
    public async Task OnlyOlderRepairableReportsCanResumeWithoutOwnerReview(string repairType, bool canContinue)
    {
        await using var db = Database();
        await SeedRepairInventory(db);
        (await db.RepairOrders.SingleAsync()).Status = "PENDING_REVIEW";
        var detail = await db.RepairDetails.SingleAsync();
        detail.Status = "PENDING_REVIEW";
        detail.RepairType = repairType;
        await Save(db);

        var tech = As(RepairControllerFactory.Create(db, new Actor(1)), "REPAIR_TECHNICIAN");
        var result = await tech.SubmitRepairableReport(1, null, default);
        if (canContinue)
            result.Should().BeOfType<OkObjectResult>();
        else
            result.Should().BeOfType<ObjectResult>().Which.StatusCode.Should().Be(409);
        (await db.RepairOrders.SingleAsync()).Status.Should().Be(canContinue ? "APPROVED" : "PENDING_REVIEW");
        (await db.RepairDetails.SingleAsync()).Status.Should().Be(canContinue ? "APPROVED" : "PENDING_REVIEW");
        (await db.RepairParts.CountAsync()).Should().Be(1);
    }

    [Fact]
    public async Task TechnicianIssuesRepairableReportPartsFromTheSelectedLotAndLegacyShelf()
    {
        await using var db = Database();
        await SeedRepairInventory(db);
        (await db.RepairDetails.SingleAsync()).RepairType = "REPAIRABLE";
        db.SpareParts.Add(new SparePart
        {
            SparePartId = 2,
            PartCode = "PIANO-PART-02",
            PartName = "Part",
            Unit = "Cái",
            StockQuantity = 3,
            LocationId = 1
        });
        await Save(db);

        var technician = As(BusinessInventoryControllerFactory.Create(db, new Actor(1)), "REPAIR_TECHNICIAN");
        (await technician.IssueMaterials(1, default)).Should().BeOfType<BadRequestObjectResult>();
        var order = await db.RepairOrders.SingleAsync();
        order.Status = "IN_PROGRESS";
        Func<Task> startWithoutPicks = () => new RepairOrderRepository(db).UpdateAsync(order);
        await startWithoutPicks.Should().ThrowAsync<BusinessRuleException>();
        db.ChangeTracker.Clear();
        Func<Task> stalePick = () => technician.IssueMaterials(1, default, new([new(1, 2, 2, LocationId: 999)]));
        await stalePick.Should().ThrowAsync<BusinessRuleException>();
        (await db.RepairMaterialAllocations.CountAsync()).Should().Be(0);

        var selection = new IssueRepairMaterialsDto([
            new(1, 2, 1, LocationId: 1), new(1, null, 1, LegacySparePartId: 2, LocationId: 1)
        ], "  Thùng gần khu sửa chữa  ");
        (await technician.IssueMaterials(1, default, selection with
        {
            OverrideReason = " "
        }))
            .Should().BeOfType<BadRequestObjectResult>();
        (await technician.IssueMaterials(1, default, selection)).Should().BeOfType<OkResult>();
        (await technician.IssueMaterials(1, default, selection)).Should().BeOfType<ConflictObjectResult>();
        (await db.RepairMaterialAllocations.CountAsync()).Should().Be(2);
        (await db.SparePartLots.SingleAsync(l => l.SparePartLotId == 1)).RemainingQuantity.Should().Be(5);
        (await db.SparePartLots.SingleAsync(l => l.SparePartLotId == 2)).RemainingQuantity.Should().Be(1);
        (await db.SparePartLots.SingleAsync(l => l.SparePartId == 2)).RemainingQuantity.Should().Be(2);
        (await db.SpareParts.SingleAsync(p => p.SparePartId == 1)).StockQuantity.Should().Be(6);
        (await db.SpareParts.SingleAsync(p => p.SparePartId == 2)).StockQuantity.Should().Be(2);
        var history = await new PianoBeauty.Infrastructure.Persistence.Repositories.RepairHistoryReader(db).Read(1, default);
        history!.Events.Should().ContainSingle(e => e.Action == "Điều chỉnh thùng hoặc số lượng lấy linh kiện"
            && e.Note == "Thùng gần khu sửa chữa" && e.Actor == "Tech");
    }

    [Fact]
    public async Task RepairIssueUsageAndCompletionReconcileCatalogAndWarehouseLotBalances()
    {
        await using var db = Database();
        await SeedRepairInventory(db);
        var warehouse = As(BusinessInventoryControllerFactory.Create(db, new Actor(1)), "WAREHOUSE_STAFF");
        (await warehouse.IssueMaterials(1, default, new([new(1, 2, 2)]))).Should().BeOfType<OkResult>();
        (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(5);
        (await db.SparePartLots.SingleAsync(l => l.SparePartLotId == 1)).RemainingQuantity.Should().Be(5);
        (await db.SparePartLots.SingleAsync(l => l.SparePartLotId == 2)).RemainingQuantity.Should().Be(0);
        var stock = await new WarehouseLocationRepository(db).GetPartStockAsync([1]);
        stock.Sum(s => s.RemainingQuantity).Should().Be(5);
        stock.Single(s => s.SparePartLotId == 2).Withdrawals.Single().Quantity.Should().Be(2);
        var catalog = new SparePartRepository(db);
        var prices = (await catalog.GetPriceBranchesAsync([1]))[1];
        prices.Should().ContainSingle();
        prices.Single().UnitCost.Should().Be(10);
        prices.Single().TotalQuantity.Should().Be(5);
        (await catalog.GetBoxCountsAsync([1]))[1].Should().Be(1);

        var order = await db.RepairOrders.SingleAsync();
        order.Status = "IN_PROGRESS";
        order.StartDate = DateTime.UtcNow;
        await Save(db);
        var allocation = await db.RepairMaterialAllocations.SingleAsync();
        var tech = As(BusinessInventoryControllerFactory.Create(db, new Actor(1)), "REPAIR_TECHNICIAN");
        (await tech.MaterialUsage(allocation.RepairMaterialAllocationId, new(1), default)).Should().BeOfType<OkResult>();
        (await tech.MaterialUsage(allocation.RepairMaterialAllocationId, new(1), default)).Should().BeOfType<ConflictObjectResult>();
        (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(6);
        stock = await new WarehouseLocationRepository(db).GetPartStockAsync([1]);
        stock.Sum(s => s.RemainingQuantity).Should().Be(6);
        stock.Single(s => s.SparePartLotId == 2).Withdrawals.Single().ReturnedQuantity.Should().Be(1);
        (await catalog.GetPriceBranchesAsync([1]))[1].Sum(p => p.TotalQuantity).Should().Be(6);
        (await catalog.GetBoxCountsAsync([1]))[1].Should().Be(2);
        order.Status = "PENDING_QA";
        await Save(db);
        db.ChangeTracker.Clear(); // Completion is a separate HTTP request/context.
        (await new CompleteRepairCommandHandler(
            new RepairOrderRepository(db),
            new InstrumentRepository(db),
            new RepairDetailRepository(db),
            new OutboundOrderRepository(db),
            new OrderHandoverRepository(db))
            .Handle(new(1, new()
            {
                CompletionDate = DateTime.UtcNow
            }), default)).IsSuccess.Should().BeTrue();
        (await db.Instruments.SingleAsync()).CurrentCostPrice.Should().Be(120);
        (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(6);
    }

    [Fact]
    public async Task DepletedReceiptIsNotResurrectedInCatalogPriceBranches()
    {
        await using var db = Database();
        await SeedRepairInventory(db);
        var receipt = new ReceivingRecord { ReceivingRecordId = 1, ReceivingCode = "RCV-USED-UP", Status = "Completed", CreatedBy = 1 };
        db.ReceivingQuantityEntries.Add(new ReceivingQuantityEntry
        {
            ReceivingQuantityEntryId = 1,
            ReceivingRecord = receipt,
            InstrumentTypeId = 1,
            ModelId = 1,
            InstrumentName = "Part",
            ContainerName = "Same box name",
            Quantity = 2,
            PurchaseUnitPrice = 20,
            LocationId = 1,
            CreatedBy = 1
        });
        (await db.SparePartLots.SingleAsync(l => l.SparePartLotId == 2)).ReceivingQuantityEntryId = 1;
        await Save(db);
        (await As(BusinessInventoryControllerFactory.Create(db, new Actor(1)), "WAREHOUSE_STAFF").IssueMaterials(1, default, new([new(1, 2, 2)]))).Should().BeOfType<OkResult>();
        var branches = (await new SparePartRepository(db).GetPriceBranchesAsync([1]))[1];
        branches.Sum(b => b.TotalQuantity).Should().Be(5);
        branches.Should().NotContain(b => b.UnitCost == 20);
    }

    [Fact]
    public async Task CancellingBeforeRepairRestoresTheSameLotOnce()
    {
        await using var db = Database();
        await SeedRepairInventory(db);
        (await As(BusinessInventoryControllerFactory.Create(db, new Actor(1)), "WAREHOUSE_STAFF").IssueMaterials(1, default, new([new(1, 2, 2)]))).Should().BeOfType<OkResult>();
        var order = await db.RepairOrders.SingleAsync();
        order.Status = "CANCELLED";
        var repo = new RepairOrderRepository(db);
        await repo.UpdateAsync(order);
        await repo.UpdateAsync(order);
        (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(7);
        (await db.SparePartLots.SingleAsync(l => l.SparePartLotId == 2)).RemainingQuantity.Should().Be(2);
        (await new WarehouseLocationRepository(db).GetPartStockAsync([1])).Sum(s => s.RemainingQuantity).Should().Be(7);
    }

    [Fact]
    public async Task TechnicianCannotTakeAnotherTechniciansParts()
    {
        await using var db = Database();
        await SeedRepairInventory(db);
        (await As(BusinessInventoryControllerFactory.Create(db, new Actor(2)), "REPAIR_TECHNICIAN").IssueMaterials(1, default)).Should().BeOfType<ForbidResult>();
        (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(7);
    }

    [Fact]
    public async Task StartingAnotherRepairRoundDoesNotReissueEarlierRoundsParts()
    {
        await using var db = Database();
        await SeedRepairInventory(db);
        var order = await db.RepairOrders.SingleAsync();
        var oldPart = await db.RepairParts.Include(p => p.RepairDetail).SingleAsync();
        oldPart.RepairDetail.Status = "COMPLETED";
        db.RepairMaterialAllocations.Add(new RepairMaterialAllocation { RepairPartId = 1, SparePartLotId = 2, Quantity = 2, UsedQuantity = 2, UnitCost = 20 });
        (await db.SparePartLots.SingleAsync(l => l.SparePartLotId == 2)).RemainingQuantity = 0;
        (await db.SpareParts.SingleAsync()).StockQuantity = 5;
        db.RepairParts.Add(new RepairPart
        {
            RepairDetail = new RepairDetail { RepairOrderId = 1, Status = "APPROVED", Description = "Second round" },
            SparePartId = 1,
            PartName = "Part",
            Quantity = 1
        });
        await Save(db);
        order.Status = "IN_PROGRESS";
        await new RepairOrderRepository(db).UpdateAsync(order);
        (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(4);
        (await db.RepairMaterialAllocations.CountAsync(a => a.RepairPartId == 1)).Should().Be(1);
        (await db.RepairMaterialAllocations.CountAsync()).Should().Be(2);
        var history = (await new WarehouseLocationRepository(db).GetPartStockAsync([1]))
            .SelectMany(stock => stock.Withdrawals)
                .OrderBy(w => w.RepairRound)
                .ToList();
        history.Should().HaveCount(2);
        history.Select(w => w.RepairRound).Should().Equal(1, 2);
        history
            .Select(w => w.TotalRepairRounds)
            .Should()
            .OnlyContain(total => total == 2);
        history[0].IsCurrentRepairRound.Should().BeFalse();
        history[0].IsIssuedAtEstimated.Should().BeTrue();
        history[1].IsCurrentRepairRound.Should().BeTrue();
        history[1].IsIssuedAtEstimated.Should().BeFalse();
    }

    [Theory]
    [InlineData(2, 3)]
    [InlineData(999, 2)]
    public async Task StaleOrInvalidSelectedContainerDoesNotConsumeInventory(long lotId, int quantity)
    {
        await using var db = Database();
        await SeedRepairInventory(db);
        var api = As(BusinessInventoryControllerFactory.Create(db, new Actor(1)), "WAREHOUSE_STAFF");
        Func<Task> issue = () => api.IssueMaterials(1, default, new([new(1, lotId, quantity)]));
        await issue.Should().ThrowAsync<BusinessRuleException>();
        (await db.SpareParts.AsNoTracking().SingleAsync()).StockQuantity.Should().Be(7);
        (await db.RepairMaterialAllocations.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task UsingTwoOfFiveReturnsThreeToOriginalLotAndRecordsOwnerHistoryOnce()
    {
        await using var db = Database();
        await SeedRepairInventory(db);
        (await db.RepairParts.SingleAsync()).Quantity = 5;
        await Save(db);
        var technician = As(BusinessInventoryControllerFactory.Create(db, new Actor(1)), "REPAIR_TECHNICIAN");
        (await technician.IssueMaterials(1, default, new([new(1, 1, 5)]))).Should().BeOfType<OkResult>();
        var order = await db.RepairOrders.SingleAsync();
        order.Status = "IN_PROGRESS";
        await Save(db);
        var allocation = await db.RepairMaterialAllocations.SingleAsync();

        (await technician.MaterialUsage(allocation.RepairMaterialAllocationId, new(2), default)).Should().BeOfType<OkResult>();
        (await technician.MaterialUsage(allocation.RepairMaterialAllocationId, new(2), default)).Should().BeOfType<ConflictObjectResult>();

        allocation.UsedQuantity.Should().Be(2);
        allocation.ReturnedQuantity.Should().Be(3);
        (await db.SparePartLots.SingleAsync(l => l.SparePartLotId == 1)).RemainingQuantity.Should().Be(3);
        (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(5);
        var audit = await db.BusinessAuditEntries.SingleAsync(a => a.Action == "RepairMaterialUsage");
        audit.PerformedBy.Should().Be(1);
        audit.AfterValue.Should().Contain("\"ReturnedQuantity\":3");
        var history = await new PianoBeauty.Infrastructure.Persistence.Repositories.RepairHistoryReader(db).Read(1, default);
        history!.Events.Should().ContainSingle(e => e.Action == "Hoàn linh kiện dư về kho"
            && e.Note!.Contains("thực dùng 2, hoàn kho 3") && e.Actor != null && e.At != null);
        history.Events.Should().ContainSingle(e => e.Action == "Tạo báo cáo kiểm định"
            && e.Note!.Contains("Linh kiện: Part × 5"));
        (await db.RepairParts.SingleAsync()).Quantity.Should().Be(2);
    }


}
