using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

public sealed class CancelMissingOutboundOrderTests
{
    [Fact]
    public async Task Cancel_ReturnsAccessoriesAndKeepsMissingInstrument()
    {
        var order = new OutboundOrder { OutboundOrderId = 1, CreatedBy = 7, Status = "Inspected", Items = [new OutboundOrderItem { InstrumentId = 3, Status = "missing" }, new OutboundOrderItem { InstrumentId = 4, Status = "lost" }], WorkflowData = "[ACCESSORY_ITEMS:[{\"accessoryId\":5,\"quantity\":2}]:ACCESSORY_ITEMS]" };
        var accessory = new Accessory { AccessoryId = 5, StockQuantity = 8 };
        var orders = new Mock<IOutboundOrderRepository>();
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var accessories = new Mock<IAccessoryRepository>();
        accessories.Setup(x => x.GetByIdAsync(5, It.IsAny<CancellationToken>())).ReturnsAsync(accessory);
        var actor = new Mock<ICurrentUserService>();
        actor.SetupGet(x => x.UserId).Returns(7);
        var uow = new Mock<IUnitOfWork>();
        uow.SetupGet(x => x.OutboundOrders).Returns(orders.Object);
        uow.SetupGet(x => x.Accessories).Returns(accessories.Object);
        uow.Setup(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()))
            .Returns<Func<CancellationToken, Task>, CancellationToken>((action, token) => action(token));

        var result = await new CancelMissingOutboundOrderCommandHandler(uow.Object, actor.Object).Handle(new(1, "Không tìm thấy đàn"), default);

        result.IsSuccess.Should().BeTrue();
        order.Status.Should().Be("Cancelled");
        order.Items.Select(item => item.Status).Should().Equal("missing", "lost");
        accessory.StockQuantity.Should().Be(10);
    }

    [Fact]
    public async Task Cancel_RejectsOrderWithAnInstrumentStillAvailable()
    {
        var order = new OutboundOrder { CreatedBy = 7, Status = "Inspected", Items = [new OutboundOrderItem { InstrumentId = 3, Status = "missing" }, new OutboundOrderItem { InstrumentId = 4, Status = "pass" }] };
        var orders = new Mock<IOutboundOrderRepository>();
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var actor = new Mock<ICurrentUserService>();
        actor.SetupGet(x => x.UserId).Returns(7);
        var uow = new Mock<IUnitOfWork>();
        uow.SetupGet(x => x.OutboundOrders).Returns(orders.Object);

        var result = await new CancelMissingOutboundOrderCommandHandler(uow.Object, actor.Object).Handle(new(1, "Không tìm thấy đàn"), default);

        result.StatusCode.Should().Be(409);
        uow.Verify(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Cancel_RejectsAnotherSalesOrder()
    {
        var orders = new Mock<IOutboundOrderRepository>();
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(new OutboundOrder { CreatedBy = 8 });
        var actor = new Mock<ICurrentUserService>();
        actor.SetupGet(x => x.UserId).Returns(7);
        var uow = new Mock<IUnitOfWork>();
        uow.SetupGet(x => x.OutboundOrders).Returns(orders.Object);

        var result = await new CancelMissingOutboundOrderCommandHandler(uow.Object, actor.Object).Handle(new(1, "Không tìm thấy đàn"), default);

        result.StatusCode.Should().Be(403);
        uow.Verify(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
    }
}
