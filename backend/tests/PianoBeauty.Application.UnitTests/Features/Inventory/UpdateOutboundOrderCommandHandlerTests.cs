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
    public async Task Handle_WhenUsedInstrumentAddedToAssignedOrder_LeavesItForTechnicianAssignment()
    {
        var order = Order();
        order.Status = "Picking";
        order.AssignedTo = 10;
        order.Items = [new OutboundOrderItem { InstrumentId = 12, Instrument = new Instrument { InstrumentId = 12, Condition = "New" } }];
        var instrument = new Instrument { InstrumentId = 13, Condition = "Used", Status = "Available", LocationId = 1 };
        var instruments = new Mock<IInstrumentRepository>();
        instruments.Setup(repo => repo.GetByIdAsync(13)).ReturnsAsync(instrument);
        _uow.SetupGet(unit => unit.Instruments).Returns(instruments.Object);
        var repairs = new Mock<IRepairOrderRepository>();
        repairs.Setup(repo => repo.GetByInstrumentIdsAsync(It.IsAny<IEnumerable<long>>(), It.IsAny<CancellationToken>())).ReturnsAsync([]);
        _uow.SetupGet(unit => unit.RepairOrders).Returns(repairs.Object);
        _orders.Setup(repo => repo.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var dto = Dto();
        dto.Status = "Picking";
        dto.InstrumentIds = [12, 13];

        var result = await new UpdateOutboundOrderCommandHandler(_uow.Object).Handle(new(1, dto), default);

        result.IsSuccess.Should().BeTrue();
        order.AssignedTo.Should().Be(10);
        order.Status.Should().Be("Assigned");
        order.Items.Single(item => item.InstrumentId == 13).RepairOrderId.Should().BeNull();
        instrument.Status.Should().Be("Reserved");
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
    public async Task Handle_WhenCancelledWithoutReason_ReturnsBadRequest()
    {
        var order = Order();
        order.Status = "Assigned";
        _orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var dto = Dto();
        dto.Status = "Cancelled";
        dto.Notes = "Lý do hủy đơn:   ";

        var result = await new UpdateOutboundOrderCommandHandler(_uow.Object).Handle(new(1, dto), default);

        result.StatusCode.Should().Be(400);
        _uow.Verify(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(),
            It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_WhenCancelled_ReturnsReservedAccessoriesOnlyOnce()
    {
        var order = Order();
        order.Status = "Assigned";
        order.WorkflowData = "[ACCESSORY_ITEMS:[{\"accessoryId\":5,\"quantity\":1},{\"accessoryId\":5,\"quantity\":2},{\"accessoryId\":6,\"quantity\":1,\"notes\":\"[RESTOCKED]\"}]:ACCESSORY_ITEMS]";
        var accessory = new Accessory { AccessoryId = 5, AccessoryName = "Ghế đàn", StockQuantity = 7 };
        var accessories = new Mock<IAccessoryRepository>();
        accessories.Setup(x => x.GetByIdAsync(5, It.IsAny<CancellationToken>())).ReturnsAsync(accessory);
        _uow.SetupGet(x => x.Accessories).Returns(accessories.Object);
        _orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var dto = Dto();
        dto.Status = "Cancelled";
        dto.Notes = "Lý do hủy đơn: Khách đổi ý";
        var handler = new UpdateOutboundOrderCommandHandler(_uow.Object);

        (await handler.Handle(new(1, dto), default)).IsSuccess.Should().BeTrue();
        accessory.StockQuantity.Should().Be(10);
        order.WorkflowData.Should().Contain("[RESTOCKED]");
        (await handler.Handle(new(1, dto), default)).IsSuccess.Should().BeFalse();
        accessory.StockQuantity.Should().Be(10);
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

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Handle_WhenInstrumentRemoved_ReturnsOnlyItsAccessories(bool includesAccessories)
    {
        var order = Order();
        order.Status = "Assigned";
        order.Items = [
            new OutboundOrderItem { InstrumentId = 12, Instrument = new Instrument { InstrumentId = 12, Status = "Available", Condition = "New" } },
            new OutboundOrderItem { InstrumentId = 13, Instrument = new Instrument { InstrumentId = 13, Status = "Available", Condition = "New" } }
        ];
        order.WorkflowData = "[ACCESSORY_ITEMS:[{\"accessoryId\":5,\"quantity\":2,\"notes\":\"[ATTACHED_TO_INSTRUMENT:12]\"},{\"accessoryId\":5,\"quantity\":1,\"notes\":\"[ATTACHED_TO_INSTRUMENT:13]\"}]:ACCESSORY_ITEMS]";
        var accessory = new Accessory { AccessoryId = 5, AccessoryName = "Ghế đàn", StockQuantity = 7 };
        var accessories = new Mock<IAccessoryRepository>();
        accessories.Setup(repo => repo.GetByIdAsync(5, It.IsAny<CancellationToken>())).ReturnsAsync(accessory);
        _uow.SetupGet(unit => unit.Accessories).Returns(accessories.Object);
        var repairs = new Mock<IRepairOrderRepository>();
        repairs.Setup(repo => repo.GetByInstrumentIdsAsync(It.IsAny<IEnumerable<long>>(), It.IsAny<CancellationToken>())).ReturnsAsync([]);
        _uow.SetupGet(unit => unit.RepairOrders).Returns(repairs.Object);
        _orders.Setup(repo => repo.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var dto = Dto();
        dto.InstrumentIds = [13];
        if (includesAccessories)
            dto.Accessories = [
                new OutboundAccessoryItemDto { AccessoryId = 5, Quantity = 2, Notes = "[ATTACHED_TO_INSTRUMENT:12]" },
                new OutboundAccessoryItemDto { AccessoryId = 5, Quantity = 1, Notes = "[ATTACHED_TO_INSTRUMENT:13]" }
            ];
        var handler = new UpdateOutboundOrderCommandHandler(_uow.Object);

        (await handler.Handle(new(1, dto), default)).IsSuccess.Should().BeTrue();
        accessory.StockQuantity.Should().Be(9);
        order.WorkflowData.Should().NotContain("[ATTACHED_TO_INSTRUMENT:12]");
        order.WorkflowData.Should().Contain("[ATTACHED_TO_INSTRUMENT:13]");
        (await handler.Handle(new(1, dto), default)).IsSuccess.Should().BeTrue();
        accessory.StockQuantity.Should().Be(9);
    }

    [Fact]
    public async Task Handle_WhenRemovedInstrumentHasPickedAccessory_WaitsForWarehouseRestock()
    {
        var order = Order();
        order.Status = "Inspected";
        order.Items = [
            new OutboundOrderItem { InstrumentId = 12, Instrument = new Instrument { InstrumentId = 12, Status = "Available" } },
            new OutboundOrderItem { InstrumentId = 13, Instrument = new Instrument { InstrumentId = 13, Status = "Available" } }
        ];
        order.WorkflowData = "[ACCESSORY_ITEMS:[{\"accessoryId\":5,\"quantity\":2,\"notes\":\"[OUTBOUND_PICKING:status=pass;available=2]\\n[ATTACHED_TO_INSTRUMENT:12]\"},{\"accessoryId\":5,\"quantity\":1,\"notes\":\"[OUTBOUND_PICKING:status=pass;available=1]\\n[ATTACHED_TO_INSTRUMENT:13]\"}]:ACCESSORY_ITEMS]";
        var accessory = new Accessory { AccessoryId = 5, AccessoryName = "Ghế đàn", StockQuantity = 7 };
        var accessories = new Mock<IAccessoryRepository>();
        accessories.Setup(repo => repo.GetByIdAsync(5, It.IsAny<CancellationToken>())).ReturnsAsync(accessory);
        _uow.SetupGet(unit => unit.Accessories).Returns(accessories.Object);
        var repairs = new Mock<IRepairOrderRepository>();
        repairs.Setup(repo => repo.GetByInstrumentIdsAsync(It.IsAny<IEnumerable<long>>(), It.IsAny<CancellationToken>())).ReturnsAsync([]);
        _uow.SetupGet(unit => unit.RepairOrders).Returns(repairs.Object);
        _orders.Setup(repo => repo.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var dto = Dto();
        dto.Status = "Inspected";
        dto.InstrumentIds = [13];
        dto.Accessories = [new OutboundAccessoryItemDto { AccessoryId = 5, Quantity = 1, Notes = "[OUTBOUND_PICKING:status=pass;available=1]\n[ATTACHED_TO_INSTRUMENT:13]" }];

        (await new UpdateOutboundOrderCommandHandler(_uow.Object).Handle(new(1, dto), default)).IsSuccess.Should().BeTrue();
        accessory.StockQuantity.Should().Be(7);
        order.WorkflowData.Should().Contain("[RESTOCK_PENDING]");
        var actor = new Mock<ICurrentUserService>();
        actor.SetupGet(user => user.UserId).Returns(1);
        var confirm = new ConfirmOutboundRestockCommandHandler(_uow.Object, actor.Object);
        (await confirm.Handle(new(1), default)).IsSuccess.Should().BeTrue();
        accessory.StockQuantity.Should().Be(9);
        order.WorkflowData.Should().Contain("[RESTOCKED]").And.NotContain("[RESTOCK_PENDING]");
        (await confirm.Handle(new(1), default)).IsSuccess.Should().BeFalse();
        accessory.StockQuantity.Should().Be(9);
    }

    private static UpdateOutboundOrderDto Dto() => new()
    {
        OrderCode = "PXK-NEW",
        OutboundDate = DateTime.UtcNow,
        Status = "Assigned",
        AssignedTo = 10
    };

    private static OutboundOrder Order() => new()
    {
        OutboundOrderId = 1,
        OrderCode = "PXK-001",
        Status = "PendingReview",
        Items = []
    };
}
