using FluentAssertions;
using PianoBeauty.Application.Features.Inventory.Services;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

/// <summary>Unit coverage for the deterministic, read-only UC-16B planner.</summary>
public sealed class SmartWarehouseArrangementPlannerTests
{
    [Fact]
    public void ConfiguredMechanismAreas_PreserveZoneAndRow_AndNeverMoveAcrossAreas()
    {
        var locations = new[] { Cell(1, "Khu vực Đàn cơ", "A1"), Cell(2, "Khu vực Đàn cơ", "A1"), Cell(3, "Khu vực Đàn điện", "E1"), Cell(4, "Khu vực Đàn điện", "E1") };
        locations[0].Description = "[cat:ACOUSTIC]";
        locations[1].Description = "[cat:ACOUSTIC]";
        locations[2].Description = "[cat:ELECTRIC]";
        locations[3].Description = "[cat:ELECTRIC]";
        var instruments = new[] { Instrument(1, 2, "Used", Model("Yamaha", "U1")), Instrument(2, 4, "New", Model("Kawai", "CA93")) };
        var result = SmartWarehouseArrangementPlanner.Build(locations, instruments);
        result.LocationUpdates.Should().BeEmpty();
        result.Moves.Should().HaveCount(2);
        result.Moves.Should().Contain(m => m.FromLocationId == 2 && m.ToLocationId == 1 && m.Aisle == "A1");
        result.Moves.Should().Contain(m => m.FromLocationId == 4 && m.ToLocationId == 3 && m.Aisle == "E1");
    }

    [Fact]
    public void Build_WhenCellFiveIsEmpty_ProposesMovingCellTenToFive()
    {
        var locations = Enumerable
            .Range(1, 10)
            .Select(index => Cell(index, "Khu vực Đàn Mới", "Dãy Yamaha"))
            .ToList();
        var model = Model("Yamaha", "U1");
        var instruments = Enumerable
            .Range(1, 10)
            .Where(index => index != 5)
            .Select(index => Instrument(index, index, "New", model))
            .ToList();

        var preview = SmartWarehouseArrangementPlanner.Build(locations, instruments);

        preview.Moves.Should().ContainSingle();
        preview.Moves[0].FromLocationId.Should().Be(10);
        preview.Moves[0].ToLocationId.Should().Be(5);
        preview.Moves[0].InstrumentName.Should().Be("Yamaha U1");
    }

    [Fact]
    public void Build_GroupsNewAndUsedInSeparateBrandAisles_WithoutMutatingInput()
    {
        var locations = Enumerable
            .Range(1, 4)
            .Select(index => Cell(index, "Khu chung", "Dãy chung"))
            .ToList();
        var instruments = new List<Instrument>
        {
            Instrument(1, 1, "New", Model("Yamaha", "U3")),
            Instrument(2, 3, "Used", Model("Kawai", "K-300"))
        };

        var preview = SmartWarehouseArrangementPlanner.Build(locations, instruments);

        preview.Zones
            .Select(zone => zone.Zone)
            .Should()
            .Equal(
            "Khu vực Đàn Mới", "Khu vực Đàn Cũ");
        preview.LocationUpdates.Should().Contain(update =>
            update.LocationId == 1 && update.ToZone == "Khu vực Đàn Mới" && update.ToAisle == "Dãy Yamaha");
        preview.LocationUpdates.Should().Contain(update =>
            update.LocationId == 3 && update.ToZone == "Khu vực Đàn Cũ" && update.ToAisle == "Dãy Kawai");
        locations.Should().OnlyContain(location => location.Zone == "Khu chung" && location.Aisle == "Dãy chung");
        instruments[0].LocationId.Should().Be(1);
        instruments[1].LocationId.Should().Be(3);
    }

    [Fact]
    public void Build_IsDeterministicAndPreviewDoesNotDependOnGeneratedTime()
    {
        var locations = new[] { Cell(1, "Khu chung", "Dãy chung") };
        var instruments = new[] { Instrument(1, 1, "New", Model("Yamaha", "U1")) };

        var first = SmartWarehouseArrangementPlanner.Build(
            locations, instruments, new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc));
        var second = SmartWarehouseArrangementPlanner.Build(
            locations, instruments, new DateTime(2026, 1, 2, 0, 0, 0, DateTimeKind.Utc));

        first.PlanId.Should().Be(second.PlanId);
        first.GeneratedAt.Should().NotBe(second.GeneratedAt);
    }

    [Fact]
    public void Build_UnknownConditionKeepsInstrumentInPlaceAndReturnsWarning()
    {
        var locations = new[] { Cell(1, "Khu chung", "Dãy chung") };
        var instruments = new[] { Instrument(1, 1, "Unknown", Model("Yamaha", "U1")) };

        var preview = SmartWarehouseArrangementPlanner.Build(locations, instruments);

        preview.Moves.Should().BeEmpty();
        preview.LocationUpdates.Should().BeEmpty();
        preview.Warnings.Should().ContainSingle(message => message.Contains("chưa xác định"));
    }

    private static WarehouseLocation Cell(int id, string zone, string aisle) => new()
    {
        LocationId = id,
        LocationCode = $"CELL-{id:00}",
        LocationName = $"Ô {id}",
        LocationType = "INSTRUMENT",
        Zone = zone,
        Aisle = aisle,
        Rack = id.ToString(),
        IsActive = true
    };

    private static InstrumentModel Model(string brand, string model) => new()
    {
        ModelId = 1,
        BrandId = 1,
        InstrumentTypeId = 1,
        ModelName = model,
        Brand = new Brand
        {
            BrandId = 1,
            BrandName = brand,
            IsActive = true
        },
        IsActive = true
    };

    private static Instrument Instrument(
        int id,
        int locationId,
        string condition,
        InstrumentModel model) => new()
        {
            InstrumentId = id,
            InventoryNumber = $"INS-{id:0000}",
            InstrumentTypeId = 1,
            ModelId = model.ModelId,
            Model = model,
            Condition = condition,
            Status = "Available",
            LocationId = locationId
        };
}
