using PianoBeauty.Application.Features.Inventory.DTOs;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Controllers;
using PianoBeauty.API.Services;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.IntegrationTests;

public sealed class WarehouseFloorPlanTests : IDisposable
{
    private readonly PianoBeautyDbContext db = new(new DbContextOptionsBuilder<PianoBeautyDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
    private WarehouseFloorPlanController Controller => new(ControllerTestSender.Create(db));
    private static WarehouseFloorPlanDocument Plan(string category = "ACOUSTIC") => new()
    {
        Areas = [new() { Id = "area", Name = "Khu A", Category = category, X = 20, Y = 20, Width = 800, Height = 500 }],
        Rows = [new() { Id = "row", Name = "A1", AreaId = "area", X = 40, Y = 80, Width = 160, Height = 80, Count = 4, Capacity = 12 }]
    };

    [Fact]
    public async Task EmptyGet_DoesNotCreateAnyLocations()
    {
        var result = Assert.IsType<WarehouseFloorPlanDocument>(Assert.IsType<OkObjectResult>(await Controller.Get(default)).Value);
        Assert.Empty(result.Areas);
        Assert.Empty(db.WarehouseLocations);
        Assert.Empty(db.WarehouseFloorPlans);
    }

    [Fact]
    public async Task Save_AccessoryAreaWithoutRows_CreatesOneLocationAndKeepsItOnRename()
    {
        var plan = Plan("ACCESSORY");
        plan.Rows.Clear();
        var saved = Assert.IsType<WarehouseFloorPlanDocument>(Assert.IsType<OkObjectResult>(await Controller.Save(plan, default)).Value);
        var location = await db.WarehouseLocations.SingleAsync();
        Assert.Equal("ACCESSORY", location.LocationType);
        Assert.Matches(@"^PK-\d{4,}$", location.LocationCode);
        Assert.Equal("Khu A", location.Zone);
        Assert.Contains("[cat:ACCESSORY]", location.Description);
        var id = location.LocationId;

        saved.Areas.Single().Name = "Khu B";
        Assert.IsType<OkObjectResult>(await Controller.Save(saved, default));
        location = await db.WarehouseLocations.SingleAsync();
        Assert.Equal(id, location.LocationId);
        Assert.Equal("Khu B", location.Zone);
    }

    [Fact]
    public async Task Save_LiquidationAreaWithoutRows_CreatesSelectableLocation()
    {
        var plan = Plan("LIQUIDATION");
        plan.Rows.Clear();
        Assert.IsType<OkObjectResult>(await Controller.Save(plan, default));
        var location = await db.WarehouseLocations.SingleAsync();
        Assert.Equal("INSTRUMENT", location.LocationType);
        Assert.Matches(@"^TL-\d{4,}$", location.LocationCode);
        Assert.Equal("Khu A", location.Zone);
        Assert.Contains("[cat:LIQUIDATION]", location.Description);
    }

    [Fact]
    public async Task Save_NewCellsUseDistinctShortCodes()
    {
        Assert.IsType<OkObjectResult>(await Controller.Save(Plan(), default));
        var codes = await db.WarehouseLocations
            .Select(location => location.LocationCode)
            .ToListAsync();
        Assert.Equal(4, codes.Count);
        Assert.Equal(4, codes.Distinct().Count());
        Assert.All(codes, code => Assert.Matches(@"^WL-\d{4,}$", code));
    }

    [Fact]
    public async Task Save_AccessoryAreas_CreateSeparateLocationsAndDeactivateRemovedEmptyArea()
    {
        var plan = Plan("ACCESSORY");
        plan.Rows.Clear();
        plan.Areas.Add(new()
        {
            Id = "area2",
            Name = "Khu B",
            Category = "ACCESSORY",
            X = 850,
            Y = 20,
            Width = 200,
            Height = 200
        });
        var saved = Assert.IsType<WarehouseFloorPlanDocument>(Assert.IsType<OkObjectResult>(await Controller.Save(plan, default)).Value);
        Assert.Equal(2, await db.WarehouseLocations.CountAsync(l => l.IsActive));
        saved.Areas.RemoveAt(0);
        Assert.IsType<OkObjectResult>(await Controller.Save(saved, default));
        Assert.Equal("Khu B", (await db.WarehouseLocations.SingleAsync(l => l.IsActive)).Zone);
    }

    [Fact]
    public async Task Save_RejectsRemovingAccessoryAreaWithStock()
    {
        var plan = Plan("ACCESSORY");
        plan.Rows.Clear();
        var saved = Assert.IsType<WarehouseFloorPlanDocument>(Assert.IsType<OkObjectResult>(await Controller.Save(plan, default)).Value);
        var location = await db.WarehouseLocations.SingleAsync();
        db.Accessories.Add(new()
        {
            AccessoryCode = "A1",
            AccessoryName = "Ghế",
            LocationId = location.LocationId,
            StockQuantity = 1
        });
        await db.SaveChangesAsync();
        saved.Areas.Clear();
        Assert.IsType<ConflictObjectResult>(await Controller.Save(saved, default));
        Assert.True(location.IsActive);
    }

    [Theory]
    [InlineData("ACOUSTIC")]
    [InlineData("ELECTRIC")]
    [InlineData("LIQUIDATION")]
    public async Task Save_RejectsRemovingAnAreaContainingAnInstrument(string category)
    {
        var saved = Assert.IsType<WarehouseFloorPlanDocument>(Assert.IsType<OkObjectResult>(await Controller.Save(Plan(category), default)).Value);
        var location = await db.WarehouseLocations.FirstAsync();
        db.Instruments.Add(new()
        {
            LocationId = location.LocationId,
            InventoryNumber = "I1",
            Condition = "Used",
            Status = "Available"
        });
        await db.SaveChangesAsync();
        saved.Areas.Clear();
        foreach (var row in saved.Rows)
            row.AreaId = null;
        Assert.IsType<ConflictObjectResult>(await Controller.Save(saved, default));
    }

    [Fact]
    public async Task Save_RejectsRemovingAnAreaContainingSpareParts()
    {
        var saved = Assert.IsType<WarehouseFloorPlanDocument>(Assert.IsType<OkObjectResult>(await Controller.Save(Plan("SPARE_PART"), default)).Value);
        var location = await db.WarehouseLocations.FirstAsync();
        db.SparePartLots.Add(new()
        {
            SparePartId = 1,
            LocationId = location.LocationId,
            RemainingQuantity = 1
        });
        await db.SaveChangesAsync();
        saved.Areas.Clear();
        foreach (var row in saved.Rows)
            row.AreaId = null;
        Assert.IsType<ConflictObjectResult>(await Controller.Save(saved, default));
    }

    [Fact]
    public async Task Save_RejectsUnplacingRowWithStock()
    {
        var saved = Assert.IsType<WarehouseFloorPlanDocument>(Assert.IsType<OkObjectResult>(await Controller.Save(Plan("SPARE_PART"), default)).Value);
        db.SparePartLots.Add(new()
        {
            SparePartId = 1,
            LocationId = saved.Rows.Single().LocationIds.First(),
            RemainingQuantity = 1
        });
        await db.SaveChangesAsync();
        saved.Rows.Single().AreaId = null;
        Assert.IsType<ConflictObjectResult>(await Controller.Save(saved, default));
    }

    [Fact]
    public async Task DeactivateLocations_RejectsEntireGroupWhenOneHasStock()
    {
        var saved = Assert.IsType<WarehouseFloorPlanDocument>(Assert.IsType<OkObjectResult>(await Controller.Save(Plan("SPARE_PART"), default)).Value);
        var ids = saved.Rows.Single().LocationIds;
        db.SparePartLots.Add(new()
        {
            SparePartId = 1,
            LocationId = ids[0],
            RemainingQuantity = 1
        });
        await db.SaveChangesAsync();
        var controller = new WarehouseLocationsController(ControllerTestSender.Create(db));
        Assert.IsType<ConflictObjectResult>(await controller.Deactivate(new(ids), default));
        Assert.Equal(ids.Count, await db.WarehouseLocations.CountAsync(l => l.IsActive));
    }

    [Fact]
    public async Task DeactivateLocations_RemovesDeletedRowFromFloorPlan()
    {
        var saved = Assert.IsType<WarehouseFloorPlanDocument>(Assert.IsType<OkObjectResult>(await Controller.Save(Plan("SPARE_PART"), default)).Value);
        var controller = new WarehouseLocationsController(ControllerTestSender.Create(db));
        Assert.IsType<NoContentResult>(await controller.Deactivate(new(saved.Rows.Single().LocationIds), default));
        var reloaded = Assert.IsType<WarehouseFloorPlanDocument>(Assert.IsType<OkObjectResult>(await Controller.Get(default)).Value);
        Assert.Empty(reloaded.Rows);
        Assert.Single(reloaded.Areas);
    }

    [Fact]
    public async Task DeactivateLocations_RemovesAreaAndRowsTogether()
    {
        var saved = Assert.IsType<WarehouseFloorPlanDocument>(Assert.IsType<OkObjectResult>(await Controller.Save(Plan("SPARE_PART"), default)).Value);
        var controller = new WarehouseLocationsController(ControllerTestSender.Create(db));
        Assert.IsType<NoContentResult>(await controller.Deactivate(new(saved.Rows.Single().LocationIds, "Khu A"), default));
        var reloaded = Assert.IsType<WarehouseFloorPlanDocument>(Assert.IsType<OkObjectResult>(await Controller.Get(default)).Value);
        Assert.Empty(reloaded.Rows);
        Assert.Empty(reloaded.Areas);
    }

    [Fact]
    public async Task Save_DeletingRowAlsoDeactivatesItsLocations()
    {
        var saved = Assert.IsType<WarehouseFloorPlanDocument>(Assert.IsType<OkObjectResult>(await Controller.Save(Plan("SPARE_PART"), default)).Value);
        saved.Rows.Clear();
        Assert.IsType<OkObjectResult>(await Controller.Save(saved, default));
        Assert.Equal(0, await db.WarehouseLocations.CountAsync(l => l.IsActive));
    }

    [Fact]
    public async Task Save_DeletingAreaAlsoDeactivatesItsLocations()
    {
        var saved = Assert.IsType<WarehouseFloorPlanDocument>(Assert.IsType<OkObjectResult>(await Controller.Save(Plan(), default)).Value);
        saved.Areas.Clear();
        saved.Rows.Clear();
        Assert.IsType<OkObjectResult>(await Controller.Save(saved, default));
        Assert.Equal(0, await db.WarehouseLocations.CountAsync(l => l.IsActive));
    }

    [Theory]
    [InlineData("ACOUSTIC", 4, "INSTRUMENT")]
    [InlineData("ELECTRIC", 4, "INSTRUMENT")]
    [InlineData("ACCESSORY", 1, "INSTRUMENT")]
    [InlineData("LIQUIDATION", 1, "INSTRUMENT")]
    [InlineData("SPARE_PART", 4, "SPARE_PART")]
    public async Task Save_CreatesCorrectHierarchy_AndReloadsDatabaseDocument(string category, int count, string type)
    {
        var saved = Assert.IsType<WarehouseFloorPlanDocument>(Assert.IsType<OkObjectResult>(await Controller.Save(Plan(category), default)).Value);
        var locations = await db.WarehouseLocations.ToListAsync();
        locations.Should().HaveCount(count).And.OnlyContain(l => l.Zone == "Khu A" && l.Aisle == "A1" && l.LocationType == type);
        locations.Should().OnlyContain(l => l.Description!.Contains($"[cat:{category}]"));
        if (category is "ACCESSORY" or "LIQUIDATION")
            locations.Should().OnlyContain(l => l.Rack == null);
        else
            locations.Should().OnlyContain(l => l.Rack != null);
        if (category == "SPARE_PART")
            locations.Should().OnlyContain(l => l.QuantityBox == 12);
        saved.Rows.Single().LocationIds.Should().BeEquivalentTo(locations.Select(l => l.LocationId));
        db.ChangeTracker.Clear();
        var reload = Assert.IsType<WarehouseFloorPlanDocument>(Assert.IsType<OkObjectResult>(await Controller.Get(default)).Value);
        reload.Revision.Should().Be(saved.Revision);
        reload.Rows.Single().LocationIds.Should().HaveCount(count);
    }

    [Fact]
    public async Task Save_ResizesExistingRackRow_AndPreservesOriginalLocations()
    {
        var plan = Plan("SPARE_PART");
        var saved = Assert.IsType<WarehouseFloorPlanDocument>(Assert.IsType<OkObjectResult>(await Controller.Save(plan, default)).Value);
        var row = saved.Rows.Single();
        var originalIds = row.LocationIds.ToArray();
        var first = await db.WarehouseLocations.FindAsync(originalIds[0]);
        first!.Rack = "5";
        var originalCode = first.LocationCode;
        await db.SaveChangesAsync();

        row.Count = 6;
        saved = Assert.IsType<WarehouseFloorPlanDocument>(Assert.IsType<OkObjectResult>(await Controller.Save(saved, default)).Value);
        row = saved.Rows.Single();
        Assert.Equal(6, row.LocationIds.Count);
        Assert.Equal(originalIds, row.LocationIds.Take(4));
        var newRacks = await db.WarehouseLocations
            .Where(l => !originalIds.Contains(l.LocationId))
            .ToListAsync();
        Assert.Equal(new[] { "6", "7" }, newRacks.Select(l => l.Rack));
        Assert.All(newRacks, l => Assert.Equal(12, l.QuantityBox));

        row.Count = 4;
        saved = Assert.IsType<WarehouseFloorPlanDocument>(Assert.IsType<OkObjectResult>(await Controller.Save(saved, default)).Value);
        Assert.Equal(originalIds, saved.Rows.Single().LocationIds);
        Assert.Equal(2, await db.WarehouseLocations.CountAsync(l => !l.IsActive));
        first = await db.WarehouseLocations.FindAsync(originalIds[0]);
        Assert.Equal(originalCode, first!.LocationCode);
        Assert.Equal("5", first.Rack);
    }

    [Fact]
    public async Task Save_RejectsReducingRackCountWhenARemovedRackHasStock()
    {
        var saved = Assert.IsType<WarehouseFloorPlanDocument>(Assert.IsType<OkObjectResult>(await Controller.Save(Plan("SPARE_PART"), default)).Value);
        var row = saved.Rows.Single();
        db.SparePartLots.Add(new()
        {
            SparePartId = 1,
            LocationId = row.LocationIds.Last(),
            RemainingQuantity = 2
        });
        await db.SaveChangesAsync();

        row.Count = 2;
        Assert.IsType<ConflictObjectResult>(await Controller.Save(saved, default));
        Assert.Equal(4, await db.WarehouseLocations.CountAsync(l => l.IsActive));
        var unchanged = Assert.IsType<WarehouseFloorPlanDocument>(Assert.IsType<OkObjectResult>(await Controller.Get(default)).Value);
        Assert.Equal(4, unchanged.Rows.Single().Count);
    }

    [Fact]
    public async Task StaleRevision_RejectsWithoutCreatingNewPositions()
    {
        Assert.IsType<OkObjectResult>(await Controller.Save(Plan(), default));
        var stale = Plan();
        stale.Areas[0].Name = "Wrong zone";
        Assert.IsType<ConflictObjectResult>(await Controller.Save(stale, default));
        db.WarehouseLocations.Should().HaveCount(4).And.OnlyContain(l => l.Zone == "Khu A");
    }

    [Fact]
    public async Task MoveExistingRow_PreservesIdsCodesAndOccupants()
    {
        db.WarehouseLocations.AddRange(Enumerable
            .Range(1, 2)
            .Select(i => new WarehouseLocation { LocationId = i, LocationCode = $"OLD-{i}", Zone = "Mới", Aisle = "Old row", Rack = i.ToString(), Description = "[cat:NEW]", IsActive = true }));
        db.Instruments.Add(new Instrument { InstrumentId = 9, LocationId = 1, InventoryNumber = "INS9", SerialNumber = "SER9", Status = "In-stock", Condition = "Used" });
        await db.SaveChangesAsync();
        var plan = Plan("ELECTRIC");
        plan.Rows[0].LocationIds = [1, 2];
        Assert.IsType<OkObjectResult>(await Controller.Save(plan, default));
        db.WarehouseLocations.Should().HaveCount(2).And.OnlyContain(l => l.Zone == "Khu A" && l.Description!.Contains("[cat:ELECTRIC]"));
        db.WarehouseLocations
            .Select(l => l.LocationCode)
            .Should()
            .BeEquivalentTo(["OLD-1", "OLD-2"]);
        db.Instruments.Single().LocationId.Should().Be(1);
    }

    [Fact]
    public async Task PartialOrCrossTypeRow_IsRejectedBeforeDatabaseChanges()
    {
        db.WarehouseLocations.AddRange(Enumerable
            .Range(1, 2)
            .Select(i => new WarehouseLocation { LocationId = i, LocationCode = $"LK{i}", LocationType = "SPARE_PART", Zone = "LK", Aisle = "L1", Rack = i.ToString(), IsActive = true }));
        await db.SaveChangesAsync();
        var plan = Plan();
        plan.Rows[0].LocationIds = [1];
        Assert.IsType<ConflictObjectResult>(await Controller.Save(plan, default));
        plan.Rows[0].LocationIds = [1, 2];
        Assert.IsType<BadRequestObjectResult>(await Controller.Save(plan, default));
        db.WarehouseLocations.Should().OnlyContain(l => l.Zone == "LK");
        Assert.Empty(db.WarehouseFloorPlans);
    }

    [Fact]
    public async Task InvalidPlacementAndDuplicateBinding_RejectBeforeCreatingAnything()
    {
        var plan = Plan();
        plan.Rows[0].X = 900;
        Assert.IsType<BadRequestObjectResult>(await Controller.Save(plan, default));
        plan = Plan();
        plan.Rows[0].LocationIds = [1, 1];
        Assert.IsType<BadRequestObjectResult>(await Controller.Save(plan, default));
        Assert.Empty(db.WarehouseLocations);
        Assert.Empty(db.WarehouseFloorPlans);
    }

    [Fact]
    public async Task UnplaceExistingRow_DoesNotDeleteLocations()
    {
        var saved = Assert.IsType<WarehouseFloorPlanDocument>(Assert.IsType<OkObjectResult>(await Controller.Save(Plan(), default)).Value);
        saved.Rows[0].AreaId = null;
        Assert.IsType<OkObjectResult>(await Controller.Save(saved, default));
        db.WarehouseLocations.Should().HaveCount(4).And.OnlyContain(l => l.IsActive);
    }

    public void Dispose() => db.Dispose();

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task DuplicateRowNames_AcrossAreasOrUnplaced_RejectBeforeSaving(bool unplaced)
    {
        var plan = Plan();
        plan.Areas.Add(new()
        {
            Id = "second",
            Name = "Khu B",
            Category = "ELECTRIC",
            X = 850,
            Y = 20,
            Width = 300,
            Height = 500
        });
        plan.Rows.Add(new()
        {
            Id = "other",
            Name = " a1 ",
            AreaId = unplaced ? null : "second",
            LocationIds = unplaced ? [99] : [],
            X = 880,
            Y = 80,
            Width = 160,
            Height = 80
        });
        Assert.IsType<BadRequestObjectResult>(await Controller.Save(plan, default));
        Assert.Empty(db.WarehouseLocations);
        Assert.Empty(db.WarehouseFloorPlans);
    }

    [Fact]
    public async Task DuplicateNameInWarehouseOutsideDocument_IsRejectedRegardlessOfAreaAndCase()
    {
        db.WarehouseLocations.Add(new()
        {
            LocationId = 99,
            LocationCode = "OLD99",
            Zone = "Other zone",
            Aisle = " a1 ",
            IsActive = true
        });
        await db.SaveChangesAsync();
        Assert.IsType<ConflictObjectResult>(await Controller.Save(Plan(), default));
        db.WarehouseLocations.Should().ContainSingle(l => l.LocationId == 99 && l.Zone == "Other zone");
        Assert.Empty(db.WarehouseFloorPlans);
    }

    [Theory]
    [InlineData(0, 10)]
    [InlineData(-1, 10)]
    [InlineData(201, 10)]
    [InlineData(4, 0)]
    [InlineData(4, -1)]
    [InlineData(4, 1001)]
    public async Task InvalidQuantities_RejectBeforeCreatingLocations(int count, int capacity)
    {
        var plan = Plan();
        plan.Rows[0].Count = count;
        plan.Rows[0].Capacity = capacity;
        Assert.IsType<BadRequestObjectResult>(await Controller.Save(plan, default));
        Assert.Empty(db.WarehouseLocations);
        Assert.Empty(db.WarehouseFloorPlans);
    }

    [Theory]
    [InlineData("count")]
    [InlineData("capacity")]
    public void FractionalQuantities_CannotBindToApiIntegerFields(string field)
    {
        var json = $"{{\"rows\":[{{\"{field}\":1.5}}]}}";
        Assert.Throws<System.Text.Json.JsonException>(() => System.Text.Json.JsonSerializer.Deserialize<WarehouseFloorPlanDocument>(json, new System.Text.Json.JsonSerializerOptions(System.Text.Json.JsonSerializerDefaults.Web)));
    }

    [Theory]
    [InlineData("WORK_ACOUSTIC")]
    [InlineData("WORK_ELECTRIC")]
    [InlineData("WORK_PICKING")]
    public async Task WorkingArea_IsAnEmptySpace_PersistsWithoutCreatingWarehouseLocations(string category)
    {
        var plan = Plan(category);
        plan.Rows.Clear();
        Assert.IsType<OkObjectResult>(await Controller.Save(plan, default));
        db.ChangeTracker.Clear();
        var reloaded = Assert.IsType<WarehouseFloorPlanDocument>(Assert.IsType<OkObjectResult>(await Controller.Get(default)).Value);
        reloaded.Areas.Single().Category.Should().Be(category);
        reloaded.Rows.Should().BeEmpty();
        db.WarehouseLocations.Should().BeEmpty();
    }
    [Theory]
    [InlineData("WORK_ACOUSTIC")]
    [InlineData("WORK_ELECTRIC")]
    [InlineData("WORK_PICKING")]
    public async Task WorkingArea_RejectsBothNewRowsAndExistingRows(string category)
    {
        var plan = Plan(category);
        Assert.IsType<BadRequestObjectResult>(await Controller.Save(plan, default));
        Assert.Empty(db.WarehouseLocations);
        Assert.Empty(db.WarehouseFloorPlans);
        db.WarehouseLocations.Add(new WarehouseLocation { LocationId = 101, LocationCode = "OLD-101", Zone = "Khu cũ", Aisle = "A1", Rack = "1", IsActive = true });
        await db.SaveChangesAsync();
        plan.Rows[0].LocationIds = [101];
        Assert.IsType<BadRequestObjectResult>(await Controller.Save(plan, default));
        db.WarehouseLocations.Single().Zone.Should().Be("Khu cũ");
        Assert.Empty(db.WarehouseFloorPlans);
    }

    [Theory]
    [InlineData(40, 40, 100, 100)] // Entirely inside.
    [InlineData(0, 200, 100, 200)] // Outside to inside.
    [InlineData(100, 200, 900, 200)] // Inside to outside.
    [InlineData(0, 200, 900, 200)] // Both endpoints outside.
    [InlineData(20, 20, 820, 520)] // Opposite boundary vertices.
    public async Task WallEnteringArea_RejectsBeforeCreatingLocations(
        double x1,
        double y1,
        double x2,
        double y2)
    {
        var plan = Plan();
        plan.Walls.Add(new()
        {
            Id = "wall",
            X1 = x1,
            Y1 = y1,
            X2 = x2,
            Y2 = y2
        });
        Assert.IsType<BadRequestObjectResult>(await Controller.Save(plan, default));
        Assert.Empty(db.WarehouseLocations);
        Assert.Empty(db.WarehouseFloorPlans);
    }

    [Theory]
    [InlineData(0, 20, 900, 20)] // Along the boundary.
    [InlineData(20, 20, 20, 520)]
    [InlineData(0, 40, 40, 0)] // Touching a corner.
    [InlineData(0, 0, 900, 0)] // Outside.
    public async Task BoundaryAndOutsideWalls_AreAllowed(
        double x1,
        double y1,
        double x2,
        double y2)
    {
        var plan = Plan();
        plan.Walls.Add(new()
        {
            Id = "wall",
            X1 = x1,
            Y1 = y1,
            X2 = x2,
            Y2 = y2
        });
        Assert.IsType<OkObjectResult>(await Controller.Save(plan, default));
        db.WarehouseLocations.Should().HaveCount(4);
    }

    [Theory]
    [InlineData("WORK_ACOUSTIC")]
    [InlineData("WORK_ELECTRIC")]
    public async Task WallEnteringWorkingArea_IsAlsoRejected(string category)
    {
        var plan = Plan(category);
        plan.Rows.Clear();
        plan.Walls.Add(new()
        {
            Id = "wall",
            X1 = 0,
            Y1 = 200,
            X2 = 900,
            Y2 = 200
        });
        Assert.IsType<BadRequestObjectResult>(await Controller.Save(plan, default));
        Assert.Empty(db.WarehouseFloorPlans);
    }

    [Fact]
    public async Task ExpandingAreaOverExistingWall_PreservesPreviousDocumentAndLocations()
    {
        var plan = Plan();
        plan.Walls.Add(new()
        {
            Id = "wall",
            X1 = 850,
            Y1 = 40,
            X2 = 850,
            Y2 = 400
        });
        var saved = Assert.IsType<WarehouseFloorPlanDocument>(Assert.IsType<OkObjectResult>(await Controller.Save(plan, default)).Value);
        var previous = db.WarehouseFloorPlans.Single().DocumentJson;
        saved.Areas[0].Width = 900;
        saved.Areas[0].Name = "Changed";
        Assert.IsType<BadRequestObjectResult>(await Controller.Save(saved, default));
        db.WarehouseFloorPlans.Single().DocumentJson.Should().Be(previous);
        db.WarehouseLocations.Should().HaveCount(4).And.OnlyContain(l => l.Zone == "Khu A");
    }

    [Fact]
    public async Task ConcaveArea_AllowsWallInGap_ButRejectsWallCrossingSeparateInteriorIntervals()
    {
        var plan = Plan();
        plan.Rows.Clear();
        plan.Areas[0].Points = [new(100, 100), new(500, 100), new(500, 500), new(400, 500), new(400, 200), new(200, 200), new(200, 500), new(100, 500)];
        plan.Walls.Add(new()
        {
            Id = "wall",
            X1 = 220,
            Y1 = 300,
            X2 = 380,
            Y2 = 300
        });
        var saved = Assert.IsType<WarehouseFloorPlanDocument>(Assert.IsType<OkObjectResult>(await Controller.Save(plan, default)).Value);
        saved.Walls[0].X1 = 0;
        saved.Walls[0].X2 = 600;
        Assert.IsType<BadRequestObjectResult>(await Controller.Save(saved, default));
        Assert.Empty(db.WarehouseLocations);
    }

    private static List<FloorPoint> LShape() => [new(20, 20), new(420, 20), new(420, 120), new(120, 120), new(120, 420), new(20, 420)];
    [Fact]
    public async Task ConcavePolygonAndGridSettings_PersistAndReload_WithoutSchemaConversion()
    {
        var plan = Plan();
        plan.Areas[0].Points = LShape();
        plan.Rows[0].X = 40;
        plan.Rows[0].Y = 40;
        plan.Rows[0].Height = 60;
        plan.ShowGrid = false;
        plan.SnapToGrid = false;
        plan.GridSize = 40;
        Assert.IsType<OkObjectResult>(await Controller.Save(plan, default));
        db.ChangeTracker.Clear();
        var saved = Assert.IsType<WarehouseFloorPlanDocument>(Assert.IsType<OkObjectResult>(await Controller.Get(default)).Value);
        saved.Areas.Single().Points.Should().HaveCount(6);
        saved.Areas[0].Width.Should().Be(400);
        saved.ShowGrid.Should().BeFalse();
        saved.SnapToGrid.Should().BeFalse();
        saved.GridSize.Should().Be(40);
    }
    [Fact]
    public async Task ConcaveGap_CannotContainRowEvenIfAllFourCornersAreInside()
    {
        var plan = Plan();
        plan.Areas[0].Points = [new(0, 0), new(400, 0), new(400, 400), new(300, 400), new(300, 100), new(100, 100), new(100, 400), new(0, 400)];
        plan.Rows[0].X = 50;
        plan.Rows[0].Y = 200;
        plan.Rows[0].Width = 300;
        plan.Rows[0].Height = 50;
        Assert.IsType<BadRequestObjectResult>(await Controller.Save(plan, default));
        Assert.Empty(db.WarehouseLocations);
    }
    [Fact]
    public async Task InvalidPolygon_RejectsBeforeCreatingLocations()
    {
        var plan = Plan();
        plan.Areas[0].Points = [new(0, 0), new(400, 400), new(0, 400), new(400, 0)];
        Assert.IsType<BadRequestObjectResult>(await Controller.Save(plan, default));
        Assert.Empty(db.WarehouseFloorPlans);
        Assert.Empty(db.WarehouseLocations);
    }
    [Fact]
    public async Task NonOverlappingPolygons_WithOverlappingBoundingBoxes_AreAllowed()
    {
        var plan = Plan();
        plan.Rows.Clear();
        plan.Areas[0].Points = LShape();
        plan.Areas.Add(new()
        {
            Id = "gap",
            Name = "Khu điện",
            Category = "ELECTRIC",
            Points = [new(140, 140), new(400, 140), new(400, 400), new(140, 400)]
        });
        Assert.IsType<OkObjectResult>(await Controller.Save(plan, default));
        var copy = Plan();
        copy.Rows.Clear();
        copy.Areas[0].Points = LShape();
        copy.Areas.Add(new()
        {
            Id = "overlap",
            Name = "Trùng",
            Category = "ELECTRIC",
            Points = LShape()
        });
        Assert.IsType<BadRequestObjectResult>(await Controller.Save(copy, default));
    }
}
