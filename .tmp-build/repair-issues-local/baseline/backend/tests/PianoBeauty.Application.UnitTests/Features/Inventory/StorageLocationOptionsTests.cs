using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.WarehouseLocations.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

public class StorageLocationOptionsTests
{
    [Fact]
    public async Task EmptyOptionsExcludeOccupiedLiquidationInactiveAndNonInstrumentCells()
    {
        var repository = new Mock<IWarehouseLocationRepository>();
        repository.Setup(r => r.GetWithCountAsync()).ReturnsAsync(new List<(WarehouseLocation, int, int)>
        {
            (new() { LocationId = 1, LocationType = "INSTRUMENT", IsActive = true }, 0, 0),
            (new() { LocationId = 2, LocationType = "INSTRUMENT", IsActive = true }, 1, 0),
            (new() { LocationId = 3, LocationType = "INSTRUMENT", Zone = "Thanh lý", IsActive = true }, 2, 0),
            (new() { LocationId = 4, LocationType = "ACCESSORY", IsActive = true }, 0, 0),
            (new() { LocationId = 5, LocationType = "INSTRUMENT", IsActive = false }, 0, 0),
        });
        var handler = new GetWarehouseLocationOptionsQueryHandler(repository.Object);
        var empty = await handler.Handle(new(EmptyOnly: true));
        Assert.Equal(new long[] { 1 }, empty.Data!.Select(l => l.LocationId));
        var all = await handler.Handle(new());
        Assert.Equal(new long[] { 1, 2, 3, 4 }, all.Data!.Select(l => l.LocationId));
    }
}
