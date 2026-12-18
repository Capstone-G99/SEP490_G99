using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Services;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.Infrastructure.Persistence.Repositories;

namespace PianoBeauty.API.IntegrationTests;

public sealed class InventoryAuditStockUpdaterTests : IDisposable
{
    private readonly PianoBeautyDbContext db = new(new DbContextOptionsBuilder<PianoBeautyDbContext>()
        .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
    private static readonly JsonObject TaskData = new() { ["id"] = "KK-STOCK" };

    private async Task<JsonObject> SeedReport()
    {
        db.SpareParts.AddRange(
            new SparePart { SparePartId = 1, PartCode = "P1", PartName = "Part 1", Unit = "Cái", StockQuantity = 142 },
            new SparePart { SparePartId = 2, PartCode = "P2", PartName = "Part 2", Unit = "Cái", StockQuantity = 143 });
        var quantities = new[] { 33, 44, 55, 66, 77 };
        for (var index = 0; index < quantities.Length; index++)
            db.SparePartLots.Add(new SparePartLot
            {
                SparePartLotId = index + 1,
                SparePartId = index < 3 ? 1 : 2,
                LocationId = 44,
                ContainerName = $"BOX-{index + 1}",
                ReceivedQuantity = quantities[index],
                RemainingQuantity = quantities[index]
            });
        db.SparePartLots.Add(new SparePartLot
        {
            SparePartLotId = 6,
            SparePartId = 1,
            LocationId = 45,
            ContainerName = "OTHER-RACK",
            ReceivedQuantity = 10,
            RemainingQuantity = 10
        });
        db.Accessories.Add(new Accessory { AccessoryId = 1, AccessoryCode = "A1", AccessoryName = "Bench", Unit = "Cái", StockQuantity = 60, LocationId = 43 });
        await db.SaveChangesAsync();
        var items = new JsonArray();
        for (var index = 0; index < quantities.Length; index++)
            items.Add(new JsonObject
            {
                ["type"] = "SPARE_PART_CONTAINER",
                ["containerId"] = $"LOT-{index + 1}",
                ["locationId"] = 44,
                ["sparePartId"] = index < 3 ? 1 : 2,
                ["expectedQuantity"] = quantities[index]
            });
        items.Add(new JsonObject { ["type"] = "ACCESSORY", ["accessoryId"] = 1, ["locationId"] = 43, ["expectedQuantity"] = 60 });
        return new JsonObject
        {
            ["id"] = "RP-STOCK",
            ["items"] = items,
            ["containerResults"] = JsonNode.Parse("""
                {"LOT-1":{"status":"good","actualQuantity":33},"LOT-2":{"status":"shortage","actualQuantity":33},
                 "LOT-3":{"status":"surplus","actualQuantity":66},"LOT-4":{"status":"damaged_box","actualQuantity":66},
                 "LOT-5":{"status":"lost","actualQuantity":0},"1":{"status":"shortage","actualQuantity":50}}
                """)
        };
    }

    [Fact]
    public async Task ApprovalUpdatesLotsAndAggregateTogetherPreservingOtherRacksAndReceivedQuantities()
    {
        var report = await SeedReport();
        var application = await new InventoryAuditStockUpdater(db).Apply(TaskData, report, 7);
        db.ChangeTracker.Clear();
        (await db.SparePartLots
            .OrderBy(l => l.SparePartLotId)
            .Select(l => l.RemainingQuantity)
            .ToListAsync())
            .Should().Equal(33, 33, 66, 66, 0, 10);
        (await db.SparePartLots
            .OrderBy(l => l.SparePartLotId)
            .Select(l => l.ReceivedQuantity)
            .ToListAsync())
            .Should().Equal(33, 44, 55, 66, 77, 10);
        (await db.SpareParts.FindAsync(1L))!.StockQuantity.Should().Be(142);
        (await db.SpareParts.FindAsync(2L))!.StockQuantity.Should().Be(66);
        (await db.Accessories.FindAsync(1L))!.StockQuantity.Should().Be(50);
        application.ReportId.Should().Be("RP-STOCK");
        JsonNode.Parse(application.ChangesJson)!.AsArray().Count.Should().Be(6);
        var stock = await new WarehouseLocationRepository(db).GetPartStockAsync([44, 45]);
        var lost = stock.Single(s => s.SparePartLotId == 5);
        lost.Withdrawals.Should().BeEmpty();
        lost.StockAdjustments.Should().ContainSingle();
        lost.StockAdjustments[0].Before.Should().Be(77);
        lost.StockAdjustments[0].After.Should().Be(0);
        lost.StockAdjustments[0].Status.Should().Be("lost");
        lost.StockAdjustments[0].ReportId.Should().Be("RP-STOCK");
        lost.StockAdjustments[0].TaskId.Should().Be("KK-STOCK");
        lost.Unit.Should().Be("Cái");
        stock.Single(s => s.SparePartLotId == 6).StockAdjustments.Should().BeEmpty();
    }

    [Fact]
    public async Task PartialAutoSubmittedReportAdjustsOnlyValidInspectedItems()
    {
        var report = await SeedReport();
        report["isPartial"] = true;
        var results = report["containerResults"]!.AsObject();
        results.Remove("LOT-3");
        results["LOT-4"] = new JsonObject { ["status"] = "", ["actualQuantity"] = "" };
        results["LOT-5"] = new JsonObject { ["status"] = "", ["actualQuantity"] = 0 };
        results.Remove("1");
        var application = await new InventoryAuditStockUpdater(db).Apply(TaskData, report, 1);
        (await db.SparePartLots
            .OrderBy(l => l.SparePartLotId)
            .Select(l => l.RemainingQuantity)
            .ToListAsync())
            .Should().Equal(33, 33, 55, 66, 77, 10);
        (await db.Accessories.FindAsync(1L))!.StockQuantity.Should().Be(60);
        JsonNode.Parse(application.ChangesJson)!.AsArray().Should().HaveCount(2);
    }

    [Fact]
    public async Task RetryingAfterCommittedApprovalDoesNotReapplyCountsOverLaterMovements()
    {
        var report = await SeedReport();
        var updater = new InventoryAuditStockUpdater(db);
        await updater.Apply(TaskData, report, 7);
        var lot = await db.SparePartLots.FindAsync(3L);
        lot!.RemainingQuantity -= 5;
        lot.Revision++;
        (await db.SpareParts.FindAsync(1L))!.StockQuantity -= 5;
        await db.SaveChangesAsync();
        await updater.Apply(TaskData, report, 7);
        (await db.SparePartLots.FindAsync(3L))!.RemainingQuantity.Should().Be(61);
        (await db.SpareParts.FindAsync(1L))!.StockQuantity.Should().Be(137);
        (await db.InventoryAuditStockApplications.CountAsync()).Should().Be(1);
    }

    [Fact]
    public async Task ChangedStockRejectsEntireApprovalWithoutPartiallyApplyingEarlierRows()
    {
        var report = await SeedReport();
        (await db.SparePartLots.FindAsync(5L))!.RemainingQuantity = 76;
        await db.SaveChangesAsync();
        await Assert.ThrowsAsync<InventoryAuditStockUpdater.StockConflict>(() => new InventoryAuditStockUpdater(db).Apply(TaskData, report, 7));
        db.ChangeTracker.Clear();
        (await db.SparePartLots.FindAsync(2L))!.RemainingQuantity.Should().Be(44);
        (await db.SparePartLots.FindAsync(3L))!.RemainingQuantity.Should().Be(55);
        (await db.SpareParts.FindAsync(2L))!.StockQuantity.Should().Be(143);
        (await db.InventoryAuditStockApplications.CountAsync()).Should().Be(0);
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(1.5)]
    [InlineData(44)]
    public async Task InvalidOrInconsistentCountCannotUpdateStock(double count)
    {
        var report = await SeedReport();
        report["containerResults"]!["LOT-2"]!["actualQuantity"] = count;
        await Assert.ThrowsAsync<InventoryAuditStockUpdater.StockConflict>(() => new InventoryAuditStockUpdater(db).Apply(TaskData, report, 7));
        db.ChangeTracker.Clear();
        (await db.SparePartLots.FindAsync(2L))!.RemainingQuantity.Should().Be(44);
        (await db.InventoryAuditStockApplications.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task MovedContainerCannotBeAdjustedAtTheOldLocation()
    {
        var report = await SeedReport();
        (await db.SparePartLots.FindAsync(5L))!.LocationId = 45;
        await db.SaveChangesAsync();
        await Assert.ThrowsAsync<InventoryAuditStockUpdater.StockConflict>(() => new InventoryAuditStockUpdater(db).Apply(TaskData, report, 7));
        db.ChangeTracker.Clear();
        (await db.SparePartLots.FindAsync(5L))!.RemainingQuantity.Should().Be(77);
    }

    public void Dispose() => db.Dispose();
}
