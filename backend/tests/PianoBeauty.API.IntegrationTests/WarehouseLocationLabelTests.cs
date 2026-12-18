using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Controllers;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.IntegrationTests;

public sealed class WarehouseLocationLabelTests : IDisposable
{
    private readonly PianoBeautyDbContext _db = new(new DbContextOptionsBuilder<PianoBeautyDbContext>()
        .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);

    [Theory]
    [InlineData("INSTRUMENT", " a2 ", "Tên mới", "Số ô / ký hiệu ô")]
    [InlineData("INSTRUMENT", "A3", " vị trí hai ", "Tên vị trí hiển thị")]
    [InlineData("SPARE_PART", " a2 ", "Tên mới", "Tên kệ")]
    [InlineData("SPARE_PART", "A3", " vị trí hai ", "Tên vị trí hiển thị")]
    public async Task UpdateLabels_RejectsEachDuplicateWithinSameAisle(
        string type,
        string rack,
        string name,
        string field)
    {
        var first = Location(1, "Khu A", "Dãy A", "A1", "Vị trí một");
        var second = Location(2, " khu a ", " dãy a ", "A2", "Vị trí hai");
        first.LocationType = type;
        second.LocationType = type;
        _db.WarehouseLocations.AddRange(first, second);
        await _db.SaveChangesAsync();

        var result = await new WarehouseLocationsController(ControllerTestSender.Create(_db)).UpdateLabels(1, new(rack, name), default);

        var conflict = Assert.IsType<ConflictObjectResult>(result);
        Assert.Contains(field, conflict.Value?.ToString() ?? "");
        var saved = await _db.WarehouseLocations.FindAsync(1L);
        Assert.Equal("A1", saved!.Rack);
        Assert.Equal("Vị trí một", saved.LocationName);
    }

    [Fact]
    public async Task UpdateLabels_RejectsDisplayNameMatchingSparePartRack()
    {
        var location = Location(1, "Khu A", "Dãy A", "K1", "Kệ số một");
        location.LocationType = "SPARE_PART";
        _db.WarehouseLocations.Add(location);
        await _db.SaveChangesAsync();

        var controller = new WarehouseLocationsController(ControllerTestSender.Create(_db));
        Assert.IsType<BadRequestObjectResult>(await controller.UpdateLabels(1, new(" K2 ", " k2 "), default));
        Assert.IsType<BadRequestObjectResult>(await controller.UpdateLabels(1, new(null, " k1 "), default));
        Assert.IsType<NoContentResult>(await controller.UpdateLabels(1, new("K2", "Kệ số hai"), default));
    }

    [Fact]
    public async Task UpdateLabels_AllowsOtherAislesAndAreasAndPreservesLocationMetadata()
    {
        _db.WarehouseLocations.AddRange(
            Location(1, "Khu A", "Dãy A", "A1", "Vị trí một"),
            Location(2, "Khu A", "Dãy B", "A2", "Vị trí hai"),
            Location(3, "Khu B", "Dãy A", "A2", "Vị trí hai"),
            Location(4, "Khu A", "Dãy A", "A2", "Vị trí hai", isActive: false));
        await _db.SaveChangesAsync();

        var controller = new WarehouseLocationsController(ControllerTestSender.Create(_db));
        Assert.IsType<NoContentResult>(await controller.UpdateLabels(1, new(" A2 ", " Vị trí hai "), default));
        Assert.IsType<NoContentResult>(await controller.UpdateLabels(1, new(null, "Vị trí hai"), default));

        var saved = await _db.WarehouseLocations.FindAsync(1L);
        Assert.Equal("A2", saved!.Rack);
        Assert.Equal("Vị trí hai", saved.LocationName);
        Assert.Equal("LOC-1", saved.LocationCode);
        Assert.Equal("Khu A", saved.Zone);
        Assert.Equal("Dãy A", saved.Aisle);
        Assert.Equal("[cat:ACOUSTIC] [grid:1,0]", saved.Description);
        Assert.True(saved.IsActive);
    }

    private static WarehouseLocation Location(
        long id,
        string zone,
        string aisle,
        string rack,
        string name,
        bool isActive = true) => new()
    {
        LocationId = id,
        LocationCode = $"LOC-{id}",
        LocationName = name,
        Description = "[cat:ACOUSTIC] [grid:1,0]",
        Zone = zone,
        Aisle = aisle,
        Rack = rack,
        IsActive = isActive
    };

    public void Dispose() => _db.Dispose();
}
