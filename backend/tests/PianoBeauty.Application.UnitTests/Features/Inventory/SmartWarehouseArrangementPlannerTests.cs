using FluentAssertions;
using PianoBeauty.Application.Features.Inventory.Services;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

/// <summary>Unit coverage for the deterministic, read-only UC-16B planner.</summary>
public sealed class SmartWarehouseArrangementPlannerTests
{
    [Fact]
    public void Build_WhenCellFiveIsEmpty_ProposesMovingCellTenToFive()
    {
        var locations = Enumerable.Range(1, 10)
            .Select(index => Cell(index, "Khu vực Đàn Mới", "Dãy Yamaha"))
            .ToList();
        var model = Model("Yamaha", "U1");
        var instruments = Enumerable.Range(1, 10)
            .Where(index => index != 5)
            .Select(index => Instrument(index, index, "New", model))
            .ToList();

        var preview = SmartWarehouseArrangementPlanner.Build(locations, instruments);

        preview.Moves.Should().ContainSingle();
        preview.Moves[0].FromLocationId.Should().Be(10);
        preview.Moves[0].ToLocationId.Should().Be(5);
        preview.Moves[0].InstrumentName.Should().Be("Yamaha U1");
        preview.LocationUpdates.Should().Contain(update =>
            update.LocationId == 10 &&
            update.ToZone == "Khu vực Dự Phòng" &&
            update.ToAisle == "Dãy Ô Trống");
    }

    [Fact]
    public void Build_GroupsNewAndUsedInSeparateBrandAisles_WithoutMutatingInput()
    {
        var locations = Enumerable.Range(1, 4)
            .Select(index => Cell(index, "Khu chung", "Dãy chung"))
            .ToList();
        var instruments = new List<Instrument>
        {
            Instrument(1, 1, "New", Model("Yamaha", "U3")),
            Instrument(2, 3, "Used", Model("Kawai", "K-300"))
        };

        var preview = SmartWarehouseArrangementPlanner.Build(locations, instruments);

        preview.Zones.Select(zone => zone.Zone).Should().Equal(
            "Khu vực Đàn Mới", "Khu vực Đàn Cũ");
        preview.LocationUpdates.Should().Contain(update =>
            update.LocationId == 1 && update.ToZone == "Khu vực Đàn Mới" && update.ToAisle == "Dãy Yamaha");
        preview.LocationUpdates.Should().Contain(update =>
            update.LocationId == 2 && update.ToZone == "Khu vực Đàn Cũ" && update.ToAisle == "Dãy Kawai");
        preview.LocationUpdates.Where(update => update.LocationId >= 3).Should().OnlyContain(update =>
            update.ToZone == "Khu vực Dự Phòng" && update.ToAisle == "Dãy Ô Trống");
        locations.Should().OnlyContain(location => location.Zone == "Khu chung" && location.Aisle == "Dãy chung");
        instruments[0].LocationId.Should().Be(1);
        instruments[1].LocationId.Should().Be(3);
    }

    [Fact]
    public void Build_InterleavedBrands_UsesEmptyCellToCreateContiguousBrandBlocks()
    {
        var locations = Enumerable.Range(1, 6)
            .Select(index => Cell(index, "Khu chung", "Dãy chung"))
            .ToList();
        var yamaha = Model("Yamaha", "U1");
        var kawai = Model("Kawai", "K-300");
        var instruments = new List<Instrument>
        {
            Instrument(1, 1, "New", yamaha),
            Instrument(2, 2, "New", kawai),
            Instrument(3, 3, "New", yamaha),
            Instrument(4, 4, "New", kawai),
            Instrument(5, 5, "New", yamaha)
        };

        var preview = SmartWarehouseArrangementPlanner.Build(locations, instruments);

        preview.Moves.Should().NotBeEmpty("interleaved Brands must be physically rearranged, not only relabelled");
        var aisleByLocation = locations.ToDictionary(location => location.LocationId, location => location.Aisle);
        foreach (var update in preview.LocationUpdates)
        {
            aisleByLocation[update.LocationId] = update.ToAisle;
        }
        aisleByLocation.Where(pair => pair.Key <= 2).Should().OnlyContain(pair => pair.Value == "Dãy Kawai");
        aisleByLocation.Where(pair => pair.Key is >= 3 and <= 5).Should().OnlyContain(pair => pair.Value == "Dãy Yamaha");
        aisleByLocation[6].Should().Be("Dãy Ô Trống");

        var simulatedOccupancy = instruments.ToDictionary(
            instrument => instrument.LocationId!.Value,
            instrument => instrument.InstrumentId);
        foreach (var move in preview.Moves)
        {
            simulatedOccupancy.Should().ContainKey(move.FromLocationId);
            simulatedOccupancy.Should().NotContainKey(
                move.ToLocationId,
                "each smart-arrangement move must target a cell empty at that step");
            var movedInstrumentId = simulatedOccupancy[move.FromLocationId];
            movedInstrumentId.Should().Be(move.InstrumentId);
            simulatedOccupancy.Remove(move.FromLocationId);
            simulatedOccupancy[move.ToLocationId] = movedInstrumentId;
        }

        var instrumentById = instruments.ToDictionary(instrument => instrument.InstrumentId);
        foreach (var occupiedCell in simulatedOccupancy)
        {
            var brand = instrumentById[occupiedCell.Value].Model.Brand.BrandName;
            aisleByLocation[occupiedCell.Key].Should().Be($"Dãy {brand}");
        }
        simulatedOccupancy.Should().NotContainKey(6, "all spare cells must finish empty in the reserve aisle");
        aisleByLocation
            .Where(pair => string.Equals(pair.Value, "Dãy Kawai", StringComparison.OrdinalIgnoreCase))
            .Should().HaveCount(2, "a Brand aisle must have exactly one cell per instrument");
        aisleByLocation
            .Where(pair => string.Equals(pair.Value, "Dãy Yamaha", StringComparison.OrdinalIgnoreCase))
            .Should().HaveCount(3, "a Brand aisle must not receive distributed spare cells");
    }

    [Fact]
    public void Build_RewritesStaleCategoryAndGridMetadataForDenseBrandRows()
    {
        var locations = new[]
        {
            Cell(1, "Khu chung", "Dãy chung", "Ghi chú [cat:USED] [grid:8,1]"),
            Cell(2, "Khu chung", "Dãy chung", "[cat:NEW] [grid:12,0]"),
            Cell(3, "Khu chung", "Dãy chung", "[grid:20,1]")
        };
        var instruments = new[]
        {
            Instrument(1, 1, "New", Model("Yamaha", "U1")),
            Instrument(2, 2, "New", Model("Yamaha", "U3"))
        };

        var preview = SmartWarehouseArrangementPlanner.Build(locations, instruments);

        preview.LocationUpdates.Single(update => update.LocationId == 1).ToDescription
            .Should().Be("Ghi chú [cat:NEW] [grid:0,0]");
        preview.LocationUpdates.Single(update => update.LocationId == 2).ToDescription
            .Should().Be("[cat:NEW] [grid:0,1]");
        preview.LocationUpdates.Single(update => update.LocationId == 3).ToDescription
            .Should().Be("[cat:RESERVE] [grid:0,0]");
    }

    [Fact]
    public void Build_BrandNamesDifferingOnlyByCase_ShareOneAisle()
    {
        var locations = Enumerable.Range(1, 3)
            .Select(index => Cell(index, "Khu chung", "Dãy chung"))
            .ToList();
        var instruments = new[]
        {
            Instrument(1, 1, "Used", Model("Kawai", "K-300")),
            Instrument(2, 2, "Used", Model("KAWAI", "BL-31"))
        };

        var preview = SmartWarehouseArrangementPlanner.Build(locations, instruments);

        preview.Zones.Should().ContainSingle().Which.AisleCount.Should().Be(1);
        preview.LocationUpdates
            .Where(update => update.ToAisle != "Dãy Ô Trống")
            .Select(update => update.ToAisle)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Should().ContainSingle();
    }

    [Fact]
    public void Build_FullInterleavedWarehouse_DoesNotReturnPartiallySortedPlan()
    {
        var locations = Enumerable.Range(1, 4)
            .Select(index => Cell(index, "Khu chung", "Dãy chung"))
            .ToList();
        var yamaha = Model("Yamaha", "U1");
        var kawai = Model("Kawai", "K-300");
        var instruments = new[]
        {
            Instrument(1, 1, "New", yamaha),
            Instrument(2, 2, "New", kawai),
            Instrument(3, 3, "New", yamaha),
            Instrument(4, 4, "New", kawai)
        };

        var preview = SmartWarehouseArrangementPlanner.Build(locations, instruments);

        preview.HasChanges.Should().BeFalse();
        preview.Moves.Should().BeEmpty();
        preview.LocationUpdates.Should().BeEmpty();
        preview.Warnings.Should().Contain(message => message.Contains("ô trống trung gian"));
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
    public void Build_NoEligibleInstrument_ReturnsPreviewWithoutMoves()
    {
        // Every instrument is terminal, so no Brand group exists and no cell is
        // assigned to a Brand aisle. The planner must still return a preview
        // instead of throwing on the missing assignment lookup — the bug
        // surfaced as HTTP 500 on the preview endpoint.
        var locations = new[]
        {
            Cell(1, "Khu chung", "Dãy chung"),
            Cell(2, "Khu chung", "Dãy chung")
        };
        var instruments = new[]
        {
            Instrument(1, 1, "New", Model("Yamaha", "U1"))
        };
        instruments[0].Status = "Scrapped";

        var preview = SmartWarehouseArrangementPlanner.Build(locations, instruments);

        preview.Moves.Should().BeEmpty();
        preview.LocationUpdates.Should().BeEmpty();
        preview.Warnings.Should().Contain(message => message.Contains("đang ở trạng thái Scrapped"));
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

    private static WarehouseLocation Cell(int id, string zone, string aisle, string? description = null) => new()
    {
        LocationId = id,
        LocationCode = $"CELL-{id:00}",
        LocationName = $"Ô {id}",
        LocationType = "INSTRUMENT",
        Zone = zone,
        Aisle = aisle,
        Rack = id.ToString(),
        Description = description,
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
