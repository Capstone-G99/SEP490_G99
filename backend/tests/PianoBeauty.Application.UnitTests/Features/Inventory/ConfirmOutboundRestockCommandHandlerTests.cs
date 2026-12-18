using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

public sealed class ConfirmOutboundRestockCommandHandlerTests
{
    private readonly Mock<IUnitOfWork> _uow = new();
    private readonly Mock<IOutboundOrderRepository> _orders = new();
    private readonly Mock<IOrderHandoverRepository> _handovers = new();
    private readonly Mock<IInstrumentRepository> _instruments = new();
    private readonly Mock<IInventoryTransactionRepository> _transactions = new();
    private readonly Mock<ICurrentUserService> _actor = new();

    public ConfirmOutboundRestockCommandHandlerTests()
    {
        var locations = new Mock<IWarehouseLocationRepository>();
        locations.Setup(r => r.GetByIdForUpdateAsync(It.IsAny<long>(), default))
            .ReturnsAsync((long id, CancellationToken _) => new WarehouseLocation { LocationId = id, IsActive = true, LocationType = "INSTRUMENT" });
        _uow.SetupGet(u => u.WarehouseLocations).Returns(locations.Object);
        _uow.SetupGet(x => x.OutboundOrders).Returns(_orders.Object);
        _uow.SetupGet(x => x.OrderHandovers).Returns(_handovers.Object);
        _uow.SetupGet(x => x.Instruments).Returns(_instruments.Object);
        _uow.SetupGet(x => x.InventoryTransactions).Returns(_transactions.Object);
        _uow.Setup(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()))
            .Returns((Func<CancellationToken, Task> action, CancellationToken token) => action(token));
        _actor.SetupGet(x => x.UserId).Returns(20);
    }

    [Fact]
    public async Task Handle_WhenOrderDoesNotExist_ReturnsNotFound()
    {
        _orders.Setup(x => x.GetByIdAsync(999, It.IsAny<CancellationToken>())).ReturnsAsync((OutboundOrder?)null);

        var result = await Handler().Handle(new(999), default);

        result.StatusCode.Should().Be(404);
    }

    [Fact]
    public async Task Handle_WhenNoItemNeedsRestock_ReturnsConflict()
    {
        var order = Order([]);
        _orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        _handovers.Setup(x => x.GetByOutboundOrderIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync((OrderHandover?)null);

        var result = await Handler().Handle(new(1), default);

        result.StatusCode.Should().Be(409);
        result.Error.Should().Contain("Không có sản phẩm");
    }

    [Fact]
    public async Task Handle_WhenItemNeedsRestock_RestoresInstrumentAndRecordsMovement()
    {
        var instrument = new Instrument { InstrumentId = 10, Condition = "New", Status = "AwaitingRestock", LocationId = 99 };
        var item = new OutboundOrderItem
        {
            InstrumentId = 10,
            Instrument = instrument,
            FromLocationId = 5,
            Status = "restock_pending"
        };
        var order = Order([item]);
        _orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        _handovers.Setup(x => x.GetByOutboundOrderIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync((OrderHandover?)null);
        _transactions.Setup(x => x.AddAsync(It.IsAny<InventoryTransaction>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((InventoryTransaction movement, CancellationToken _) => movement);
        _instruments.Setup(x => x.UpdateAsync(instrument, It.IsAny<CancellationToken>())).Returns(Task.CompletedTask);
        _orders.Setup(x => x.UpdateAsync(order, It.IsAny<CancellationToken>())).Returns(Task.CompletedTask);
        _uow.Setup(x => x.SaveChangesAsync(It.IsAny<CancellationToken>())).ReturnsAsync(1);

        var result = await Handler().Handle(new(1), default);

        result.IsSuccess.Should().BeTrue();
        instrument.Status.Should().Be("Available");
        instrument.LocationId.Should().Be(5);
        item.Status.Should().Be("restocked");
        _transactions.Verify(x => x.AddAsync(It.Is<InventoryTransaction>(m =>
            m.TransactionType == "Restocked" && m.FromLocationId == 99 && m.ToLocationId == 5),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    private ConfirmOutboundRestockCommandHandler Handler() => new(_uow.Object, _actor.Object);
    private static OutboundOrder Order(List<OutboundOrderItem> items) => new()
    {
        OutboundOrderId = 1,
        OrderCode = "PXK-1",
        Status = "Cancelled",
        CreatedBy = 1,
        Items = items
    };
}
