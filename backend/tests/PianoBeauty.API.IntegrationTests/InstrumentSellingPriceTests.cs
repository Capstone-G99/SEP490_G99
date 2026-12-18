using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Controllers;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.Infrastructure.Persistence.Repositories;

namespace PianoBeauty.API.IntegrationTests;

public partial class BusinessOperationsTests
{
    private static Instrument PricedInstrument(long id, string condition = "Used", long modelId = 1) => new()
    {
        InstrumentId = id,
        InventoryNumber = $"PRICE-{id}",
        SerialNumber = $"SER-{id}",
        ModelId = modelId,
        InstrumentTypeId = 1,
        Condition = condition,
        Status = "Available",
        PurchasePrice = 100,
        CurrentCostPrice = 120,
        LocationId = 1,
    };

    [Fact]
    public async Task InstrumentSellingPrice_OverrideSurvivesGroupChangesAndDoesNotAffectOtherSerials()
    {
        await using var db = Database();
        await Seed(db);
        var first = PricedInstrument(1);
        var second = PricedInstrument(2, "Repaired");
        db.AddRange(first, second);
        await Save(db);
        var owner = As(new InstrumentSellingPricesController(ControllerTestSender.Create(db, new Actor(1))), "BUSINESS_OWNER");
        (await owner.SetPrice(new(1, "Used", 500, 1), default)).Should().BeOfType<OkObjectResult>();
        (await owner.SetInstrumentPrice(1, new(450), default)).Should().BeOfType<OkObjectResult>();
        (await owner.SetPrice(new(1, "Repaired", 600, 1), default)).Should().BeOfType<OkObjectResult>();

        var future = PricedInstrument(3, "Đã sửa chữa");
        db.Add(future);
        await Save(db);
        db.ChangeTracker.Clear();
        var items = await new InstrumentRepository(db).GetAllAsync();
        items.Single(item => item.InstrumentId == 1).SellingPrice.Should().Be(450);
        items.Single(item => item.InstrumentId == 1).GroupSellingPrice.Should().Be(600);
        items.Single(item => item.InstrumentId == 1).SellingPriceOverride.Should().Be(450);
        items
            .Where(item => item.InstrumentId != 1)
            .Should()
            .OnlyContain(item => item.SellingPrice == 600 && item.SellingPriceOverride == null);
        items.Should().OnlyContain(item => item.PurchasePrice == 100 && item.CurrentCostPrice == 120);
    }

    [Fact]
    public async Task InstrumentSellingPrice_ResetUsesLatestGroupPriceAndIsIdempotent()
    {
        await using var db = Database();
        await Seed(db);
        var instrument = PricedInstrument(1);
        db.Add(instrument);
        await Save(db);
        var owner = As(new InstrumentSellingPricesController(ControllerTestSender.Create(db, new Actor(1))), "BUSINESS_OWNER");
        await owner.SetPrice(new(1, "Used", 500), default);
        await owner.SetInstrumentPrice(1, new(450), default);
        await owner.SetPrice(new(1, "Used", 700), default);
        (await owner.ResetInstrumentPrice(1, default)).Should().BeOfType<OkObjectResult>();
        (await owner.ResetInstrumentPrice(1, default)).Should().BeOfType<OkObjectResult>();
        await InstrumentSellingPrices.ApplyAsync(db, [instrument]);
        instrument.SellingPrice.Should().Be(700);
        instrument.SellingPriceOverride.Should().BeNull();
        (await db.InstrumentSellingPriceOverrides.CountAsync()).Should().Be(0);
        (await db.BusinessAuditEntries.CountAsync(entry => entry.Action == "UseGroupPrice")).Should().Be(1);
        await owner.SetPrice(new(1, "Used", 800), default);
        await InstrumentSellingPrices.ApplyAsync(db, [instrument]);
        instrument.SellingPrice.Should().Be(800);
    }

    [Fact]
    public async Task InstrumentSellingPrice_ZeroOverrideIsValidWithoutAGroupAndDoesNotFallBack()
    {
        await using var db = Database();
        await Seed(db);
        var first = PricedInstrument(1);
        var second = PricedInstrument(2);
        db.AddRange(first, second);
        await Save(db);
        var owner = As(new InstrumentSellingPricesController(ControllerTestSender.Create(db, new Actor(1))), "BUSINESS_OWNER");
        (await owner.SetInstrumentPrice(1, new(0), default)).Should().BeOfType<OkObjectResult>();
        await InstrumentSellingPrices.ApplyAsync(db, [first, second]);
        first.SellingPrice.Should().Be(0);
        first.GroupSellingPrice.Should().BeNull();
        second.SellingPrice.Should().BeNull();
        await owner.SetPrice(new(1, "Used", 500), default);
        await InstrumentSellingPrices.ApplyAsync(db, [first, second]);
        first.SellingPrice.Should().Be(0);
        second.SellingPrice.Should().Be(500);
        await owner.ResetInstrumentPrice(1, default);
        await InstrumentSellingPrices.ApplyAsync(db, [first]);
        first.SellingPrice.Should().Be(500);
    }

    [Theory]
    [InlineData("-1")]
    [InlineData("0.001")]
    [InlineData("10000000000000000")]
    public async Task InstrumentSellingPrice_InvalidAmountCannotChangeSavedPrices(string amount)
    {
        await using var db = Database();
        await Seed(db);
        db.Add(PricedInstrument(1));
        await Save(db);
        var owner = As(new InstrumentSellingPricesController(ControllerTestSender.Create(db, new Actor(1))), "BUSINESS_OWNER");
        await owner.SetPrice(new(1, "Used", 500), default);
        await owner.SetInstrumentPrice(1, new(450), default);
        var invalid = decimal.Parse(amount, System.Globalization.CultureInfo.InvariantCulture);
        (await owner.SetInstrumentPrice(1, new(invalid), default)).Should().BeOfType<BadRequestObjectResult>();
        (await owner.SetPrice(new(1, "Used", invalid), default)).Should().BeOfType<BadRequestObjectResult>();
        (await db.InstrumentSellingPriceGroups.SingleAsync()).SellingPrice.Should().Be(500);
        (await db.InstrumentSellingPriceOverrides.SingleAsync()).SellingPrice.Should().Be(450);
    }

    [Fact]
    public async Task InstrumentSellingPrice_MissingAmountAndUnknownInstrumentAreRejected()
    {
        await using var db = Database();
        await Seed(db);
        var owner = As(new InstrumentSellingPricesController(ControllerTestSender.Create(db, new Actor(1))), "BUSINESS_OWNER");
        (await owner.SetPrice(new(1, "Used", null), default)).Should().BeOfType<BadRequestObjectResult>();
        (await owner.SetInstrumentPrice(999, new(null), default)).Should().BeOfType<BadRequestObjectResult>();
        (await owner.SetInstrumentPrice(999, new(100), default)).Should().BeOfType<NotFoundObjectResult>();
        (await owner.ResetInstrumentPrice(999, default)).Should().BeOfType<NotFoundObjectResult>();
        (await db.BusinessAuditEntries.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task InstrumentGroups_FiltersStockAndOrdersEachGroupByReceiptThenId()
    {
        await using var db = Database();
        await Seed(db);
        var items = Enumerable.Range(1, 9).Select(id => PricedInstrument(id)).ToArray();
        items[0].ReceivedAt = new DateTime(2026, 1, 2);
        items[1].ReceivedAt = items[2].ReceivedAt = new DateTime(2026, 1, 1);
        items[3].IsSurplus = true;
        items[4].PurchasePrice = 200;
        items[5].Status = "Sold";
        items[6].Status = "Lost";
        items[7].Status = "Scrapped";
        items[8].Status = "Dispatching";
        db.AddRange(items);
        await Save(db);

        var controller = As(BusinessInventoryControllerFactory.Create(db, new Actor(1)), "SALE_STAFF");
        var result = (await controller.InstrumentGroups(default)).Should().BeOfType<OkObjectResult>().Subject;
        var groups = result.Value.Should().BeAssignableTo<IReadOnlyList<InstrumentGroupDto>>().Subject;
        groups.Should().HaveCount(3);
        groups.Sum(g => g.Quantity).Should().Be(5);
        var standard = groups.Single(g => !g.IsSurplus && g.PurchasePrice == 100);
        standard.Instruments.Select(i => i.InstrumentId).Should().Equal(2L, 3L, 1L);
    }

    [Fact]
    public async Task InstrumentSellingPrice_GroupApiDoesNotHidePerInstrumentOverrides()
    {
        await using var db = Database();
        await Seed(db);
        db.AddRange(PricedInstrument(1), PricedInstrument(2));
        await Save(db);
        var owner = As(new InstrumentSellingPricesController(ControllerTestSender.Create(db, new Actor(1))), "BUSINESS_OWNER");
        await owner.SetPrice(new(1, "Used", 500), default);
        await owner.SetInstrumentPrice(1, new(450), default);
        var inventory = As(BusinessInventoryControllerFactory.Create(db, new Actor(1)), "BUSINESS_OWNER");
        var result = (await inventory.InstrumentGroups(default)).Should().BeOfType<OkObjectResult>().Subject;
        var group = System.Text.Json.JsonSerializer.SerializeToElement(result.Value).EnumerateArray().Single();
        group.GetProperty("SellingPrice").GetDecimal().Should().Be(500);
        var individual = group.GetProperty("Instruments").EnumerateArray().Single(item => item.GetProperty("InstrumentId").GetInt64() == 1);
        individual.GetProperty("SellingPrice").GetDecimal().Should().Be(450);
    }

    [Fact]
    public async Task InstrumentSellingPrice_ConfirmedOrderKeepsItsSnapshotAfterPriceChanges()
    {
        await using var db = Database();
        await Seed(db);
        var instrument = PricedInstrument(1);
        db.Add(instrument);
        await Save(db);
        var owner = As(new InstrumentSellingPricesController(ControllerTestSender.Create(db, new Actor(1))), "BUSINESS_OWNER");
        await owner.SetPrice(new(1, "Used", 500), default);
        await owner.SetInstrumentPrice(1, new(450), default);
        await InstrumentSellingPrices.ApplyAsync(db, [instrument]);
        var line = new OutboundOrderItem
        {
            Instrument = instrument,
            FromLocationId = 1,
            SalePrice = instrument.SellingPrice,
            OutboundOrder = new OutboundOrder { OrderCode = "OVERRIDE-SNAPSHOT", Status = "Completed", CreatedBy = 1 }
        };
        db.Add(line);
        await Save(db);
        await owner.SetPrice(new(1, "Used", 700), default);
        await owner.SetInstrumentPrice(1, new(600), default);
        db.ChangeTracker.Clear();
        (await db.OutboundOrderItems.SingleAsync()).SalePrice.Should().Be(450);
        (await new InstrumentRepository(db).GetByIdAsync(1))!.SellingPrice.Should().Be(600);
    }
}
