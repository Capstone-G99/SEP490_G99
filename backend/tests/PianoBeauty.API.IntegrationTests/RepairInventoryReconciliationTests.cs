using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Controllers;
using PianoBeauty.Application.Features.Repairs.Commands;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.Infrastructure.Persistence.Repositories;

namespace PianoBeauty.API.IntegrationTests;

public partial class BusinessOperationsTests
{
    private static async Task SeedRepairInventory(PianoBeautyDbContext db)
    {
        await Seed(db);
        var part = new SparePart { SparePartId = 1, PartCode = "PIANO-PART", PartName = "Part", Unit = "Cái", StockQuantity = 7, LocationId = 1 };
        var instrument = new Instrument { InstrumentId = 1, ModelId = 1, InstrumentTypeId = 1, InventoryNumber = "REPAIR-STOCK", Condition = "Used", Status = "Out-for-repair", PurchasePrice = 100, CurrentCostPrice = 100 };
        var order = new RepairOrder { RepairOrderId = 1, Instrument = instrument, TechnicianId = 1, Status = "APPROVED" };
        var detail = new RepairDetail { RepairDetailId = 1, RepairOrder = order, Description = "Current repair", Status = "APPROVED" };
        db.AddRange(part, new RepairPart { RepairPartId = 1, RepairDetail = detail, SparePartId = 1, PartName = "Part", Quantity = 2 },
            new SparePartLot { SparePartLotId = 1, SparePartId = 1, ContainerName = "Same box name", UnitCost = 10, ReceivedQuantity = 5, RemainingQuantity = 5, LocationId = 1 },
            new SparePartLot { SparePartLotId = 2, SparePartId = 1, ContainerName = "Same box name", UnitCost = 20, ReceivedQuantity = 2, RemainingQuantity = 2, LocationId = 1 });
        await Save(db);
    }

    [Fact]
    public async Task RepairIssueUsageAndCompletionReconcileCatalogAndWarehouseLotBalances()
    {
        await using var db = Database(); await SeedRepairInventory(db);
        var warehouse = As(new BusinessInventoryController(db, new Actor(1)), "WAREHOUSE_STAFF");
        (await warehouse.IssueMaterials(1, default, new([new(1, 2, 2)]))).Should().BeOfType<OkResult>();
        (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(5);
        (await db.SparePartLots.SingleAsync(l => l.SparePartLotId == 1)).RemainingQuantity.Should().Be(5);
        (await db.SparePartLots.SingleAsync(l => l.SparePartLotId == 2)).RemainingQuantity.Should().Be(0);
        var stock = await new WarehouseLocationRepository(db).GetPartStockAsync([1]);
        stock.Sum(s => s.RemainingQuantity).Should().Be(5);
        stock.Single(s => s.SparePartLotId == 2).Withdrawals.Single().Quantity.Should().Be(2);
        var catalog = new SparePartRepository(db);
        var prices = (await catalog.GetPriceBranchesAsync([1]))[1];
        prices.Should().ContainSingle(); prices.Single().UnitCost.Should().Be(10); prices.Single().TotalQuantity.Should().Be(5);
        (await catalog.GetBoxCountsAsync([1]))[1].Should().Be(1);

        var order = await db.RepairOrders.SingleAsync(); order.Status = "IN_PROGRESS"; order.StartDate = DateTime.UtcNow; await Save(db);
        var allocation = await db.RepairMaterialAllocations.SingleAsync();
        var tech = As(new BusinessInventoryController(db, new Actor(1)), "REPAIR_TECHNICIAN");
        (await tech.MaterialUsage(allocation.RepairMaterialAllocationId, new(1), default)).Should().BeOfType<OkResult>();
        (await tech.MaterialUsage(allocation.RepairMaterialAllocationId, new(1), default)).Should().BeOfType<ConflictObjectResult>();
        (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(6);
        stock = await new WarehouseLocationRepository(db).GetPartStockAsync([1]);
        stock.Sum(s => s.RemainingQuantity).Should().Be(6);
        stock.Single(s => s.SparePartLotId == 2).Withdrawals.Single().ReturnedQuantity.Should().Be(1);
        (await catalog.GetPriceBranchesAsync([1]))[1].Sum(p => p.TotalQuantity).Should().Be(6);
        (await catalog.GetBoxCountsAsync([1]))[1].Should().Be(2);
        order.Status = "PENDING_QA"; await Save(db);
        db.ChangeTracker.Clear(); // Completion is a separate HTTP request/context.
        (await new CompleteRepairCommandHandler(new RepairOrderRepository(db), new InstrumentRepository(db), new RepairDetailRepository(db), new OutboundOrderRepository(db), new OrderHandoverRepository(db))
            .Handle(new(1, new() { CompletionDate = DateTime.UtcNow }), default)).IsSuccess.Should().BeTrue();
        (await db.Instruments.SingleAsync()).CurrentCostPrice.Should().Be(120);
        (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(6);
    }

    [Fact]
    public async Task DepletedReceiptIsNotResurrectedInCatalogPriceBranches()
    {
        await using var db = Database(); await SeedRepairInventory(db);
        var receipt = new ReceivingRecord { ReceivingRecordId = 1, ReceivingCode = "RCV-USED-UP", Status = "Completed", CreatedBy = 1 };
        db.ReceivingQuantityEntries.Add(new ReceivingQuantityEntry { ReceivingQuantityEntryId = 1, ReceivingRecord = receipt, InstrumentTypeId = 1,
            ModelId = 1, InstrumentName = "Part", ContainerName = "Same box name", Quantity = 2, PurchaseUnitPrice = 20, LocationId = 1, CreatedBy = 1 });
        (await db.SparePartLots.SingleAsync(l => l.SparePartLotId == 2)).ReceivingQuantityEntryId = 1; await Save(db);
        (await As(new BusinessInventoryController(db, new Actor(1)), "WAREHOUSE_STAFF").IssueMaterials(1, default, new([new(1, 2, 2)]))).Should().BeOfType<OkResult>();
        var branches = (await new SparePartRepository(db).GetPriceBranchesAsync([1]))[1];
        branches.Sum(b => b.TotalQuantity).Should().Be(5);
        branches.Should().NotContain(b => b.UnitCost == 20);
    }

    [Fact]
    public async Task CancellingBeforeRepairRestoresTheSameLotOnce()
    {
        await using var db = Database(); await SeedRepairInventory(db);
        (await As(new BusinessInventoryController(db, new Actor(1)), "WAREHOUSE_STAFF").IssueMaterials(1, default, new([new(1, 2, 2)]))).Should().BeOfType<OkResult>();
        var order = await db.RepairOrders.SingleAsync(); order.Status = "CANCELLED";
        var repo = new RepairOrderRepository(db); await repo.UpdateAsync(order); await repo.UpdateAsync(order);
        (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(7);
        (await db.SparePartLots.SingleAsync(l => l.SparePartLotId == 2)).RemainingQuantity.Should().Be(2);
        (await new WarehouseLocationRepository(db).GetPartStockAsync([1])).Sum(s => s.RemainingQuantity).Should().Be(7);
    }

    [Fact]
    public async Task TechnicianCannotTakeAnotherTechniciansParts()
    {
        await using var db = Database(); await SeedRepairInventory(db);
        (await As(new BusinessInventoryController(db, new Actor(2)), "REPAIR_TECHNICIAN").IssueMaterials(1, default)).Should().BeOfType<ForbidResult>();
        (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(7);
    }

    [Fact]
    public async Task StartingAnotherRepairRoundDoesNotReissueEarlierRoundsParts()
    {
        await using var db = Database(); await SeedRepairInventory(db);
        var order = await db.RepairOrders.SingleAsync();
        var oldPart = await db.RepairParts.Include(p => p.RepairDetail).SingleAsync();
        oldPart.RepairDetail.Status = "COMPLETED";
        db.RepairMaterialAllocations.Add(new RepairMaterialAllocation { RepairPartId = 1, SparePartLotId = 2, Quantity = 2, UsedQuantity = 2, UnitCost = 20 });
        (await db.SparePartLots.SingleAsync(l => l.SparePartLotId == 2)).RemainingQuantity = 0;
        (await db.SpareParts.SingleAsync()).StockQuantity = 5;
        db.RepairParts.Add(new RepairPart { RepairDetail = new RepairDetail { RepairOrderId = 1, Status = "APPROVED", Description = "Second round" },
            SparePartId = 1, PartName = "Part", Quantity = 1 });
        await Save(db);
        order.Status = "IN_PROGRESS";
        await new RepairOrderRepository(db).UpdateAsync(order);
        (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(4);
        (await db.RepairMaterialAllocations.CountAsync(a => a.RepairPartId == 1)).Should().Be(1);
        (await db.RepairMaterialAllocations.CountAsync()).Should().Be(2);
        var history = (await new WarehouseLocationRepository(db).GetPartStockAsync([1]))
            .SelectMany(stock => stock.Withdrawals).OrderBy(w => w.RepairRound).ToList();
        history.Should().HaveCount(2);
        history.Select(w => w.RepairRound).Should().Equal(1, 2);
        history.Select(w => w.TotalRepairRounds).Should().OnlyContain(total => total == 2);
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
        await using var db = Database(); await SeedRepairInventory(db);
        var api = As(new BusinessInventoryController(db, new Actor(1)), "WAREHOUSE_STAFF");
        Func<Task> issue = () => api.IssueMaterials(1, default, new([new(1, lotId, quantity)]));
        await issue.Should().ThrowAsync<BusinessRuleException>();
        (await db.SpareParts.AsNoTracking().SingleAsync()).StockQuantity.Should().Be(7);
        (await db.RepairMaterialAllocations.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task SupplementaryRequestIssuesOnlyTwoExtraPartsAfterFiveWereReceived()
    {
        await using var db = Database(); await SeedRepairInventory(db);
        (await db.RepairParts.SingleAsync()).Quantity = 5; await Save(db);
        var technician = As(new BusinessInventoryController(db, new Actor(1)), "REPAIR_TECHNICIAN");
        (await technician.IssueMaterials(1, default, new([new(1, 1, 5)]))).Should().BeOfType<OkResult>();
        var order = await db.RepairOrders.SingleAsync(); order.Status = "IN_PROGRESS"; await Save(db);

        (await technician.SupplementMaterials(1, new("Need seven total; request two more", [new(1, 2)]), default)).Should().BeOfType<OkObjectResult>();

        order.Status.Should().Be("PENDING_REVIEW");
        order.IsMaterialsIssued.Should().BeFalse();
        (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(2);
        (await db.RepairMaterialAllocations.CountAsync()).Should().Be(1);
        var extra = await db.RepairParts.Include(p => p.RepairDetail).SingleAsync(p => p.RepairPartId != 1);
        extra.Quantity.Should().Be(2);
        extra.RepairDetail.RepairType.Should().Be("MATERIAL_SUPPLEMENT");
        (await technician.SupplementMaterials(1, new("duplicate", [new(1, 2)]), default)).Should().BeOfType<ConflictObjectResult>();
        (await technician.IssueMaterials(1, default)).Should().BeOfType<ConflictObjectResult>();

        db.ChangeTracker.Clear(); // Owner approval runs in a new request/context.
        var approve = new UpdateRepairOrderCommandHandler(new RepairOrderRepository(db), new UserRepository(db),
            new RepairPartRepository(db), new RepairDetailRepository(db), new SparePartRepository(db), new InstrumentRepository(db));
        var approved = await approve.Handle(new(1, new() { TechnicianId = 1, Status = "APPROVED" }), default);
        approved.IsSuccess.Should().BeTrue();
        (await technician.IssueMaterials(1, default, new([new(extra.RepairPartId, 2, 2)]))).Should().BeOfType<OkResult>();
        (await db.RepairMaterialAllocations.SumAsync(a => a.Quantity)).Should().Be(7);
        (await db.RepairMaterialAllocations.CountAsync(a => a.RepairPartId == 1)).Should().Be(1);
        (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(0);
        (await db.BusinessAuditEntries.CountAsync(a => a.Action == "RepairMaterialSupplement")).Should().Be(1);
    }

    [Fact]
    public async Task UsingTwoOfFiveReturnsThreeToOriginalLotAndRecordsOwnerHistoryOnce()
    {
        await using var db = Database(); await SeedRepairInventory(db);
        (await db.RepairParts.SingleAsync()).Quantity = 5; await Save(db);
        var technician = As(new BusinessInventoryController(db, new Actor(1)), "REPAIR_TECHNICIAN");
        (await technician.IssueMaterials(1, default, new([new(1, 1, 5)]))).Should().BeOfType<OkResult>();
        var order = await db.RepairOrders.SingleAsync(); order.Status = "IN_PROGRESS"; await Save(db);
        var allocation = await db.RepairMaterialAllocations.SingleAsync();

        (await technician.MaterialUsage(allocation.RepairMaterialAllocationId, new(2), default)).Should().BeOfType<OkResult>();
        (await technician.MaterialUsage(allocation.RepairMaterialAllocationId, new(2), default)).Should().BeOfType<ConflictObjectResult>();

        allocation.UsedQuantity.Should().Be(2); allocation.ReturnedQuantity.Should().Be(3);
        (await db.SparePartLots.SingleAsync(l => l.SparePartLotId == 1)).RemainingQuantity.Should().Be(3);
        (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(5);
        var audit = await db.BusinessAuditEntries.SingleAsync(a => a.Action == "RepairMaterialUsage");
        audit.PerformedBy.Should().Be(1);
        audit.AfterValue.Should().Contain("\"ReturnedQuantity\":3");
        var history = await new PianoBeauty.API.Services.RepairHistoryReader(db).Read(1, default);
        history!.Events.Should().ContainSingle(e => e.Action == "Hoàn linh kiện dư về kho"
            && e.Note!.Contains("thực dùng 2, hoàn kho 3") && e.Actor != null && e.At != null);
    }

    [Theory]
    [InlineData(2, "IN_PROGRESS", 1, 2, "forbidden")]
    [InlineData(1, "APPROVED", 1, 2, "conflict")]
    [InlineData(1, "IN_PROGRESS", 1, 0, "badrequest")]
    [InlineData(1, "IN_PROGRESS", 999, 2, "badrequest")]
    public async Task InvalidSupplementDoesNotChangeStockOrExistingReports(long technicianId, string status, long partId, int quantity, string expected)
    {
        await using var db = Database(); await SeedRepairInventory(db);
        var order = await db.RepairOrders.SingleAsync(); order.Status = status; await Save(db);
        var technician = As(new BusinessInventoryController(db, new Actor(technicianId)), "REPAIR_TECHNICIAN");
        var result = await technician.SupplementMaterials(1, new("More parts", [new(partId, quantity)]), default);
        if (expected == "forbidden") result.Should().BeOfType<ForbidResult>();
        else if (expected == "conflict") result.Should().BeOfType<ConflictObjectResult>();
        else result.Should().BeOfType<BadRequestObjectResult>();
        (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(7);
        (await db.RepairDetails.CountAsync()).Should().Be(1);
        (await db.BusinessAuditEntries.CountAsync()).Should().Be(0);
        order.Status.Should().Be(status);
    }
}
