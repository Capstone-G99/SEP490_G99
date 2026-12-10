using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

public sealed class GetOrderHandoversQueryHandlerTests
{
    private readonly Mock<IOrderHandoverRepository> _repository = new();

    [Fact]
    public async Task Handle_WhenRepositoryIsEmpty_ReturnsEmptyList()
    {
        _repository.Setup(x => x.GetAllAsync(null, null, It.IsAny<CancellationToken>())).ReturnsAsync([]);

        var result = await new GetOrderHandoversQueryHandler(_repository.Object).Handle(new(), default);

        result.IsSuccess.Should().BeTrue();
        result.Data.Should().BeEmpty();
    }

    [Fact]
    public async Task Handle_WhenFiltersAreProvided_ForwardsFilters()
    {
        _repository.Setup(x => x.GetAllAsync("WAITING_PICKING", "BG-001", It.IsAny<CancellationToken>()))
            .ReturnsAsync([]);

        await new GetOrderHandoversQueryHandler(_repository.Object)
            .Handle(new("WAITING_PICKING", "BG-001"), default);

        _repository.Verify(x => x.GetAllAsync("WAITING_PICKING", "BG-001", It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_WhenRemovedItemsExist_ExcludesThemFromTotals()
    {
        var handover = Handover();
        handover.Items =
        [
            new OrderHandoverItem { InstrumentId = 10, Quantity = 1, SalePrice = 100 },
            new OrderHandoverItem { AccessoryId = 20, Quantity = 2, SalePrice = 10 },
            new OrderHandoverItem { InstrumentId = 11, Quantity = 1, SalePrice = 500, Notes = "[REMOVED_FROM_HANDOVER]" }
        ];
        _repository.Setup(x => x.GetAllAsync(null, null, It.IsAny<CancellationToken>())).ReturnsAsync([handover]);

        var result = await new GetOrderHandoversQueryHandler(_repository.Object).Handle(new(), default);

        var dto = result.Data!.Single();
        dto.ItemCount.Should().Be(3);
        dto.InstrumentCount.Should().Be(1);
        dto.AccessoryCount.Should().Be(2);
        dto.TotalAmount.Should().Be(120);
    }

    [Fact]
    public async Task Handle_WhenCancellationMarkerExists_ReturnsCancellingUser()
    {
        var handover = Handover();
        handover.Status = "CANCELLED";
        handover.Notes = "[CANCELLED_BY_USER_ID:12]\nLý do hủy";
        _repository.Setup(x => x.GetAllAsync(null, null, It.IsAny<CancellationToken>())).ReturnsAsync([handover]);

        var result = await new GetOrderHandoversQueryHandler(_repository.Object).Handle(new(), default);

        result.Data!.Single().CancelledByUserId.Should().Be(12);
        result.Data!.Single().Status.Should().Be("CANCELLED");
    }

    private static OrderHandover Handover() => new()
    {
        OrderHandoverId = 1,
        HandoverCode = "BG-001",
        CustomerName = "Customer",
        SaleStaffId = 2,
        SaleStaff = new User { UserId = 2, Username = "sale", FullName = "Sale Staff" },
        Status = "WAITING_PICKING",
        SalesChannel = "Retail"
    };
}
