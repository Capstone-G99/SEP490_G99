using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Controllers;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.IntegrationTests;

public sealed class SparePartPurchaseTests : IDisposable
{
    private readonly PianoBeautyDbContext db = new(new DbContextOptionsBuilder<PianoBeautyDbContext>()
        .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
    private SparePartPurchasesController Controller => new(ControllerTestSender.Create(db, new Actor()));
    private sealed class Actor : ICurrentUserService
    {
        public long? UserId => 1; public bool IsAuthenticated => true;
    }
    private async Task Seed(int stock = 100, decimal cost = 1000)
    {
        db.WarehouseLocations.Add(new WarehouseLocation { LocationId = 1, LocationCode = "LK-A1", LocationType = "SPARE_PART", IsActive = true });
        db.SpareParts.Add(new SparePart
        {
            SparePartId = 1,
            PartCode = "KEY",
            PartName = "Phím đàn",
            Category = "Phím",
            Unit = "Cái",
            StockQuantity = stock,
            UnitPrice = cost,
            LocationId = 1,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        });
        await db.SaveChangesAsync();
    }
    private static PianoBeauty.Application.Features.SparePartPurchases.LineInput Line(long? id, int quantity, decimal boxPrice) =>
        new(id, "Phím đàn", "Phím", "Cái", [new(quantity, boxPrice, 1)]);
    private static PianoBeauty.Application.Features.SparePartPurchases.PurchaseInput Input(
        decimal shipping,
        params PianoBeauty.Application.Features.SparePartPurchases.LineInput[] lines) =>
        new(Guid.NewGuid().ToString(), "Shopee", "ORDER-1", DateTime.UtcNow, shipping, "Test", [.. lines]);
    private static JsonElement Result(IActionResult result) => JsonSerializer.SerializeToElement(Assert.IsType<OkObjectResult>(result).Value,
        new JsonSerializerOptions(JsonSerializerDefaults.Web));
    private Task<SparePart> Part(long id = 1) => db.SpareParts.AsNoTracking().SingleAsync(p => p.SparePartId == id);

    [Fact]
    public async Task ReceiptAllowsTodayInVietnamAndRejectsTomorrow()
    {
        await Seed(0, 0);
        var vietnamToday = DateTime.UtcNow.AddHours(7).Date;
        var noonTodayUtc = DateTime.SpecifyKind(vietnamToday.AddHours(5), DateTimeKind.Utc);
        var today = Input(0, Line(1, 1, 1000)) with
        {
            ReceivedAt = noonTodayUtc
        };
        Assert.IsType<OkObjectResult>(await Controller.Receive(today, default));
        var tomorrow = Input(0, Line(1, 1, 1000)) with
        {
            ReceivedAt = noonTodayUtc.AddDays(1)
        };
        Assert.Equal(400, Assert.IsType<ObjectResult>(await Controller.Receive(tomorrow, default)).StatusCode);
    }

    [Fact]
    public async Task NewReceiptsUseSequentialCodesAndMatchingBoxCodes()
    {
        await Seed(0, 0);
        var first = Result(await Controller.Receive(Input(0, Line(1, 1, 1000)), default));
        var second = Result(await Controller.Receive(Input(0, Line(1, 1, 1000)), default));

        first.GetProperty("receiptCode").GetString().Should().Be("PN-LK-0001");
        second.GetProperty("receiptCode").GetString().Should().Be("PN-LK-0002");
        var boxes = await db.SparePartLots.Select(lot => lot.ContainerName).ToListAsync();
        boxes.Should().Contain("PN-LK-0001-1-B1").And.Contain("PN-LK-0002-1-B1");
        var stock = await new PianoBeauty.Infrastructure.Persistence.Repositories.WarehouseLocationRepository(db)
            .GetPartStockAsync([1]);
        var box = stock.Single(x => x.ContainerName == "PN-LK-0001-1-B1");
        box.ReceivingCode.Should().Be("PN-LK-0001");
        box.PurchaseReceiptId.Should().Be(first.GetProperty("id").GetInt64());
        var receipt = Result(await Controller.List(default, box.PurchaseReceiptId));
        receipt.GetArrayLength().Should().Be(1);
        receipt[0].GetProperty("receiptCode").GetString().Should().Be(box.ReceivingCode);
    }

    [Fact]
    public async Task ReceiptCountIncludesAllReceiptsBeyondTheListLimit()
    {
        db.SparePartPurchaseReceipts.AddRange(Enumerable
            .Range(1, 203)
            .Select(id => new SparePartPurchaseReceipt
        {
            Id = id,
            RequestId = Guid.NewGuid().ToString(),
            ReceiptCode = $"PN-{id}",
            DetailsJson = "{}"
        }));
        await db.SaveChangesAsync();

        Result(await Controller.Count(default)).GetProperty("total").GetInt32().Should().Be(203);
    }

    [Fact]
    public async Task UserExample_100At1000_Plus100At2000_Equals200At1500()
    {
        await Seed();
        var result = Result(await Controller.Receive(Input(0, Line(1, 100, 200000)), default));
        (await Part()).StockQuantity.Should().Be(200);
        (await Part()).UnitPrice.Should().Be(1500);
        (await db.SpareParts.CountAsync()).Should().Be(1);
        var lots = await db.SparePartLots.ToListAsync();
        lots.Sum(l => l.RemainingQuantity).Should().Be(200);
        lots.Should().OnlyContain(l => l.UnitCost == 1500);
        result.GetProperty("details").GetProperty("lines")[0].GetProperty("previousQuantity").GetInt32().Should().Be(100);
    }

    [Fact]
    public async Task ShippingIsEqualPerType_ThenSpreadOverEachTypesQuantity()
    {
        await Seed();
        db.SpareParts.Add(new SparePart { SparePartId = 2, PartCode = "STRING", PartName = "Dây đàn", Category = "Dây", Unit = "Sợi" });
        await db.SaveChangesAsync();
        var result = Result(await Controller.Receive(Input(30000, Line(1, 100, 200000), Line(2, 10, 50000)), default));
        (await Part()).UnitPrice.Should().Be(1575);
        (await Part(2)).UnitPrice.Should().Be(6500);
        var lines = result.GetProperty("details").GetProperty("lines");
        lines[0].GetProperty("shippingAllocation").GetDecimal().Should().Be(15000);
        lines[1].GetProperty("shippingAllocation").GetDecimal().Should().Be(15000);
        result.GetProperty("totalCost").GetDecimal().Should().Be(280000);
    }

    [Fact]
    public async Task SameTypeOnMultipleLines_CountsOnceForShipping_AndProducesSeparateBoxes()
    {
        await Seed(0, 0);
        var result = Result(await Controller.Receive(Input(10000, Line(1, 50, 50000), Line(1, 50, 150000)), default));
        var lines = result.GetProperty("details").GetProperty("lines");
        lines.GetArrayLength().Should().Be(1);
        lines[0].GetProperty("boxes").GetArrayLength().Should().Be(2);
        (await Part()).StockQuantity.Should().Be(100);
        (await Part()).UnitPrice.Should().Be(2100);
        (await db.SparePartLots.CountAsync()).Should().Be(2);
    }

    [Fact]
    public async Task OnlyRemainingStockIsAveraged_PreviousRepairAllocationsStayAtIssuedCost()
    {
        await Seed(50, 1000);
        db.SparePartLots.Add(new SparePartLot
        {
            SparePartLotId = 1,
            SparePartId = 1,
            ContainerName = "OLD",
            ReceivedQuantity = 200,
            RemainingQuantity = 50,
            UnitCost = 1000,
            LocationId = 1,
            ReceivedAt = DateTime.UtcNow.AddDays(-2)
        });
        db.RepairMaterialAllocations.Add(new RepairMaterialAllocation
        {
            RepairMaterialAllocationId = 1,
            SparePartLotId = 1,
            RepairPartId = 123,
            Quantity = 150,
            UnitCost = 1000
        });
        await db.SaveChangesAsync();
        Result(await Controller.Receive(Input(0, Line(1, 100, 200000)), default));
        (await Part()).StockQuantity.Should().Be(150);
        (await Part()).UnitPrice.Should().Be(1666.67m);
        (await db.RepairMaterialAllocations.SingleAsync()).UnitCost.Should().Be(1000);
    }

    [Fact]
    public async Task SelectingExistingOrEnteringSameName_ReusesTheCatalogIdentity()
    {
        await Seed();
        Result(await Controller.Receive(Input(0, Line(null, 100, 200000)), default));
        (await db.SpareParts.CountAsync()).Should().Be(1);
        (await Part()).StockQuantity.Should().Be(200);
    }

    [Fact]
    public async Task RetryingSameRequestDoesNotDoubleStock_AndChangedPayloadConflicts()
    {
        await Seed();
        var input = Input(0, Line(1, 100, 200000));
        var first = Result(await Controller.Receive(input, default));
        var second = Result(await Controller.Receive(input, default));
        first.GetProperty("id").GetInt64().Should().Be(second.GetProperty("id").GetInt64());
        (await Part()).StockQuantity.Should().Be(200);
        (await db.SparePartPurchaseReceipts.CountAsync()).Should().Be(1);
        Assert.IsType<ObjectResult>(await Controller.Receive(input with
        {
            ShippingCost = 1000
        }, default)).StatusCode.Should().Be(409);
    }

    [Fact]
    public async Task InvalidShelfOrQuantity_DoesNotChangeStock()
    {
        await Seed();
        Assert.IsType<ObjectResult>(await Controller.Receive(Input(0, Line(1, 0, 1000)), default)).StatusCode.Should().Be(400);
        var line = new PianoBeauty.Application.Features.SparePartPurchases.LineInput(1, null, null, null, [new(10, 1000, 999)]);
        Assert.IsType<ObjectResult>(await Controller.Receive(Input(0, line), default)).StatusCode.Should().Be(409);
        (await Part()).StockQuantity.Should().Be(100);
        (await db.SparePartPurchaseReceipts.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task LegacyBoxRecordsOfSameTypeShareOneWeightedAverage()
    {
        await Seed();
        var first = await db.SpareParts.SingleAsync();
        first.PartCode = "KEY-1";
        first.PartName = "Phím đàn (DB-01)";
        db.SpareParts.Add(new SparePart
        {
            SparePartId = 2,
            PartCode = "KEY-2",
            PartName = "Phím đàn (DB-02)",
            Category = "Phím",
            Unit = "Cái",
            StockQuantity = 100,
            UnitPrice = 2000
        });
        await db.SaveChangesAsync();
        var result = Result(await Controller.Receive(Input(0, Line(2, 100, 300000)), default));
        (await Part()).UnitPrice.Should().Be(2000);
        (await Part(2)).UnitPrice.Should().Be(2000);
        (await db.SpareParts.SumAsync(p => p.StockQuantity)).Should().Be(300);
        (await db.SpareParts.CountAsync()).Should().Be(2);
        result.GetProperty("details").GetProperty("lines")[0].GetProperty("previousQuantity").GetInt32().Should().Be(200);
    }

    [Fact]
    public async Task FractionalShippingAllocationsRetainTheEntireShippingAmount()
    {
        await Seed(0, 0);
        db.SpareParts.AddRange(new SparePart { SparePartId = 2, PartCode = "HAM", PartName = "Búa", Unit = "Cái" },
            new SparePart { SparePartId = 3, PartCode = "STRING", PartName = "Dây", Unit = "Sợi" });
        await db.SaveChangesAsync();
        var result = Result(await Controller.Receive(Input(1, Line(1, 1, 1), Line(2, 1, 1), Line(3, 1, 1)), default));
        var lines = result
            .GetProperty("details")
            .GetProperty("lines")
            .EnumerateArray()
            .ToList();
        lines.Sum(l => l.GetProperty("shippingAllocation").GetDecimal()).Should().Be(1);
        lines[^1].GetProperty("shippingAllocation").GetDecimal().Should().Be(.34m);
    }

    [Fact]
    public async Task ReceiptKeepsPurchasePricesAndShelfSnapshotAfterLaterReceipts()
    {
        await Seed();
        var input = Input(0, Line(1, 100, 200000));
        Result(await Controller.Receive(input, default));
        var original = (await db.SparePartPurchaseReceipts.SingleAsync()).DetailsJson;
        Result(await Controller.Receive(Input(0, Line(1, 100, 500000)), default));
        (await db.SparePartPurchaseReceipts.SingleAsync(r => r.RequestId == input.RequestId)).DetailsJson.Should().Be(original);
    }

    [Fact]
    public async Task AccessoryLineUpdatesAccessoryStockAndWeightedPurchaseCost()
    {
        await Seed();
        db.WarehouseLocations.Add(new WarehouseLocation { LocationId = 2, LocationCode = "PK-A1", LocationType = "INSTRUMENT", Zone = "Khu vực Phụ Kiện", IsActive = true });
        db.Accessories.Add(new Accessory
        {
            AccessoryId = 7,
            AccessoryCode = "BENCH",
            AccessoryName = "Ghế đàn",
            Unit = "Cái",
            StockQuantity = 10,
            PurchasePrice = 1000,
            LocationId = 2,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        });
        await db.SaveChangesAsync();
        var line = new PianoBeauty.Application.Features.SparePartPurchases.LineInput(null, null, null, null, [new(10, 30000, 2)])
        {
            ItemType = "ACCESSORY",
            AccessoryId = 7
        };

        var result = Result(await Controller.Receive(Input(0, line), default));

        var accessory = await db.Accessories.AsNoTracking().SingleAsync(item => item.AccessoryId == 7);
        accessory.StockQuantity.Should().Be(20);
        accessory.PurchasePrice.Should().Be(2000);
        var snapshot = result.GetProperty("details").GetProperty("lines")[0];
        snapshot.GetProperty("itemType").GetString().Should().Be("ACCESSORY");
        snapshot.GetProperty("accessoryId").GetInt64().Should().Be(7);
    }

    [Fact]
    public async Task NewAccessoryLineCreatesCatalogItemAndReceivesItsStock()
    {
        await Seed();
        db.WarehouseLocations.Add(new WarehouseLocation { LocationId = 2, LocationCode = "PK-A1", LocationType = "INSTRUMENT", Zone = "Phụ kiện", IsActive = true });
        await db.SaveChangesAsync();
        var line = new PianoBeauty.Application.Features.SparePartPurchases.LineInput(null, "Khăn phủ đàn", "Bảo vệ", "Cái", [new(5, 50000, 2)])
        {
            ItemType = "ACCESSORY"
        };

        var result = Result(await Controller.Receive(Input(0, line), default));

        var accessory = await db.Accessories.AsNoTracking().SingleAsync();
        result.GetProperty("receiptCode").GetString().Should().Be("PN-PK-0001");
        accessory.AccessoryCode.Should().Be("PK-0001");
        accessory.AccessoryName.Should().Be("Khăn phủ đàn");
        accessory.StockQuantity.Should().Be(5);
        accessory.PurchasePrice.Should().Be(10000);
        result.GetProperty("details").GetProperty("lines")[0].GetProperty("accessoryId").GetInt64().Should().Be(accessory.AccessoryId);
    }

    public void Dispose() => db.Dispose();
}
