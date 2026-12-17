using Microsoft.AspNetCore.Mvc;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.API.IntegrationTests;

public partial class BusinessOperationsTests
{
    [Fact]
    public async Task BusinessInventory_InvalidInputPreservesBadRequestMessage()
    {
        await using var db = Database();
        var controller = As(BusinessInventoryControllerFactory.Create(db, new Actor(1)), "ADMIN");

        IActionResult[] responses =
        [
            await controller.Recommendations(1, 0, default),
            await controller.RequestReturn(new("", 1, "return"), default),
            await controller.InspectReturn(1, new("invalid"), default),
            await controller.CreateStocktake(new("count", 1, []), default)
        ];

        foreach (var response in responses)
            response.Should().BeOfType<BadRequestObjectResult>().Subject.Value
                .Should().Be(BusinessInventoryResponseDto.DefaultError);
    }

    [Fact]
    public async Task BusinessInventory_RemovedEndpointsRemainGone()
    {
        await using var db = Database();
        var controller = As(BusinessInventoryControllerFactory.Create(db, new Actor(1)), "ADMIN");

        IActionResult[] responses =
        [
            await controller.LotSources(default),
            await controller.ReconcileLot(new(1, 2, "lot", 1, 3, DateTime.UtcNow), default),
            await controller.SellingPrice(1, new(123), default)
        ];

        foreach (var response in responses)
            response.Should().BeOfType<ObjectResult>().Subject.StatusCode.Should().Be(410);
    }
}
