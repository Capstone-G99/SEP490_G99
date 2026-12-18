using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

public sealed class DeleteOutboundOrderCommandHandlerTests
{
    private readonly Mock<IUnitOfWork> _uow = new();
    private readonly Mock<IOutboundOrderRepository> _orders = new();
    private readonly Mock<IOrderHandoverRepository> _handovers = new();

    public DeleteOutboundOrderCommandHandlerTests()
    {
        _uow.SetupGet(x => x.OutboundOrders).Returns(_orders.Object);
        _uow.SetupGet(x => x.OrderHandovers).Returns(_handovers.Object);
    }

    [Fact]
    public async Task Handle_WhenOrderDoesNotExist_ReturnsNotFound()
    {
        _orders.Setup(x => x.GetByIdAsync(999, It.IsAny<CancellationToken>())).ReturnsAsync((OutboundOrder?)null);

        var result = await new DeleteOutboundOrderCommandHandler(_uow.Object).Handle(new(999), default);

        result.StatusCode.Should().Be(404);
    }

    [Fact]
    public async Task Handle_WithLegacyHandover_AllowsDeletingUnissuedOrder()
    {
        var order = Order();
        _orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        _uow.Setup(u => u.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), default))
            .Returns((Func<CancellationToken, Task> action, CancellationToken token) => action(token));
        _handovers.Setup(x => x.GetByOutboundOrderIdAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new OrderHandover { OrderHandoverId = 5, CustomerName = "Customer" });

        var result = await new DeleteOutboundOrderCommandHandler(_uow.Object).Handle(new(1), default);

        result.StatusCode.Should().Be(200);
        order.Status.Should().Be("Deleted");
        _orders.Verify(r => r.UpdateAsync(order, default), Times.Once);
        _handovers.VerifyNoOtherCalls();
    }

    [Theory]
    [InlineData("Completed", false)]
    [InlineData("Picking", true)]
    public async Task Handle_WhenIssuedHistoryExists_ReturnsConflict(string status, bool wasIssued)
    {
        var order = Order();
        order.Status = status;
        order.Items = [new OutboundOrderItem { InstrumentId = 10, WasIssued = wasIssued }];
        _orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        _handovers.Setup(x => x.GetByOutboundOrderIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync((OrderHandover?)null);

        var result = await new DeleteOutboundOrderCommandHandler(_uow.Object).Handle(new(1), default);

        result.StatusCode.Should().Be(409);
        _uow.Verify(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    private static OutboundOrder Order() => new()
    {
        OutboundOrderId = 1,
        OrderCode = "PXK-1",
        Status = "Assigned",
        Items = []
    };
}
