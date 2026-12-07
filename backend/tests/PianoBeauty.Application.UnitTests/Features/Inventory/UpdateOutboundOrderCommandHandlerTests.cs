using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

public sealed class UpdateOutboundOrderCommandHandlerTests
{
    private readonly Mock<IUnitOfWork> _uow = new();
    private readonly Mock<IOutboundOrderRepository> _orders = new();

    public UpdateOutboundOrderCommandHandlerTests()
    {
        _uow.SetupGet(x => x.OutboundOrders).Returns(_orders.Object);
        _uow.Setup(x => x.ExecuteInTransactionAsync(
                It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()))
            .Returns<Func<CancellationToken, Task>, CancellationToken>((action, token) => action(token));
    }

    [Fact]
    public async Task Handle_WhenOrderDoesNotExist_ReturnsNotFound()
    {
        _orders.Setup(x => x.GetByIdAsync(999, It.IsAny<CancellationToken>())).ReturnsAsync((OutboundOrder?)null);

        var result = await new UpdateOutboundOrderCommandHandler(_uow.Object).Handle(new(999, Dto()), default);

        result.StatusCode.Should().Be(404);
        _orders.Verify(x => x.CodeExistsAsync(It.IsAny<string>(), It.IsAny<long?>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_WhenOrderCodeAlreadyExists_ReturnsConflict()
    {
        _orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(Order());
        _orders.Setup(x => x.CodeExistsAsync("PXK-NEW", 1, It.IsAny<CancellationToken>())).ReturnsAsync(true);

        var result = await new UpdateOutboundOrderCommandHandler(_uow.Object).Handle(new(1, Dto()), default);

        result.StatusCode.Should().Be(409);
        result.Error.Should().Contain("đã tồn tại");
    }

    [Theory]
    [InlineData("Dispatched")]
    [InlineData("Completed")]
    [InlineData("Failed")]
    [InlineData("Cancelled")]
    public async Task Handle_WhenOrderIsFinalized_ReturnsConflict(string status)
    {
        var order = Order();
        order.Status = status;
        _orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        _orders.Setup(x => x.CodeExistsAsync("PXK-NEW", 1, It.IsAny<CancellationToken>())).ReturnsAsync(false);

        var result = await new UpdateOutboundOrderCommandHandler(_uow.Object).Handle(new(1, Dto()), default);

        result.StatusCode.Should().Be(409);
        _orders.Verify(x => x.UpdateAsync(It.IsAny<OutboundOrder>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_WhenUnassignedOrderIsAlreadyWaitingPicking_AllowsSaleContentUpdate()
    {
        var order = Order();
        order.Status = "Assigned";
        order.AssignedTo = null;
        _orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        _orders.Setup(x => x.CodeExistsAsync("PXK-NEW", 1, It.IsAny<CancellationToken>())).ReturnsAsync(false);

        var dto = Dto();
        dto.AssignedTo = null;
        dto.CustomerName = "Khách hàng cập nhật";
        var result = await new UpdateOutboundOrderCommandHandler(_uow.Object).Handle(new(1, dto), default);

        result.IsSuccess.Should().BeTrue();
        order.AssignedTo.Should().BeNull();
        _orders.Verify(x => x.UpdateAsync(order, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_WhenOrderIsPendingDispatch_KeepsPendingDispatchAfterSaleEdit()
    {
        var order = Order();
        order.Status = "PendingDispatch";
        order.DispatchOrder = new DispatchOrder { DispatchOrderId = 7, OutboundOrderId = order.OutboundOrderId };
        _orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        _orders.Setup(x => x.CodeExistsAsync("PXK-NEW", 1, It.IsAny<CancellationToken>())).ReturnsAsync(false);

        var dto = Dto();
        dto.Status = "PendingDispatch";
        dto.CustomerName = "Khách hàng cập nhật";
        var result = await new UpdateOutboundOrderCommandHandler(_uow.Object).Handle(new(1, dto), default);

        result.IsSuccess.Should().BeTrue();
        order.Status.Should().Be("PendingDispatch");
    }

    [Fact]
    public async Task Handle_WhenAccessoryRemoved_ReturnsStockOnlyOnce()
    {
        var order = Order();
        order.Status = "Assigned";
        order.WorkflowData = "[ACCESSORY_ITEMS:[{\"accessoryId\":5,\"quantity\":2,\"notes\":\"[ATTACHED_TO_INSTRUMENT:12]\"}]:ACCESSORY_ITEMS]";
        var accessory = new Accessory { AccessoryId = 5, AccessoryName = "Ghế đàn", StockQuantity = 8 };
        var accessories = new Mock<IAccessoryRepository>();
        accessories.Setup(x => x.GetByIdAsync(5, It.IsAny<CancellationToken>())).ReturnsAsync(accessory);
        _uow.SetupGet(x => x.Accessories).Returns(accessories.Object);
        _orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var dto = Dto();
        dto.Accessories = [];
        var handler = new UpdateOutboundOrderCommandHandler(_uow.Object);

        (await handler.Handle(new(1, dto), default)).IsSuccess.Should().BeTrue();
        accessory.StockQuantity.Should().Be(10);
        (await handler.Handle(new(1, dto), default)).IsSuccess.Should().BeTrue();
        accessory.StockQuantity.Should().Be(10);
    }

    private static UpdateOutboundOrderDto Dto() => new()
    {
        OrderCode = "PXK-NEW", OutboundDate = DateTime.UtcNow, Status = "Assigned", AssignedTo = 10
    };

    private static OutboundOrder Order() => new()
    {
        OutboundOrderId = 1, OrderCode = "PXK-001", Status = "PendingReview", Items = []
    };
}
