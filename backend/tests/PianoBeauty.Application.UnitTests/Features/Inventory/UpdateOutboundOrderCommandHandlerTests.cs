using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

public sealed class UpdateOutboundOrderCommandHandlerTests
{
    private readonly Mock<IUnitOfWork> _uow = new();
    private readonly Mock<IOutboundOrderRepository> _orders = new();

    public UpdateOutboundOrderCommandHandlerTests() => _uow.SetupGet(x => x.OutboundOrders).Returns(_orders.Object);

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
    [InlineData("PendingDispatch")]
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

    private static UpdateOutboundOrderDto Dto() => new()
    {
        OrderCode = "PXK-NEW", OutboundDate = DateTime.UtcNow, Status = "Assigned", AssignedTo = 10
    };

    private static OutboundOrder Order() => new()
    {
        OutboundOrderId = 1, OrderCode = "PXK-001", Status = "PendingReview", Items = []
    };
}
