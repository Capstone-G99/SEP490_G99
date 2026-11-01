using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

public class CancelOrderHandoverTests
{
    private readonly Mock<IUnitOfWork> uow = new();
    private readonly Mock<IOrderHandoverRepository> handovers = new();
    private readonly Mock<IOutboundOrderRepository> orders = new();
    private readonly Mock<IInstrumentRepository> instruments = new();
    private readonly Mock<IAccessoryRepository> accessories = new();
    private readonly Mock<IRepairOrderRepository> repairOrders = new();
    private readonly OrderHandover handover = new() { OrderHandoverId = 1, HandoverCode = "BG-1", SaleStaffId = 12,
        CustomerName = "Customer", OutboundOrderId = 2, Status = "PENDING",
        Items = [new() { AccessoryId = 3, Quantity = 2 }] };
    private readonly OutboundOrder order = new() { OutboundOrderId = 2, OrderCode = "PXK-BG-1", Status = "PendingReview",
        Items = [new() { InstrumentId = 4, Instrument = new() { InstrumentId = 4, Status = "Reserved", Condition = "New" } }] };
    private readonly Accessory accessory = new() { AccessoryId = 3, StockQuantity = 5 };

    public CancelOrderHandoverTests()
    {
        uow.Setup(x => x.OrderHandovers).Returns(handovers.Object);
        uow.Setup(x => x.OutboundOrders).Returns(orders.Object);
        uow.Setup(x => x.Instruments).Returns(instruments.Object);
        uow.Setup(x => x.Accessories).Returns(accessories.Object);
        uow.Setup(x => x.RepairOrders).Returns(repairOrders.Object);
        handovers.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(handover);
        orders.Setup(x => x.GetByIdAsync(2, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        accessories.Setup(x => x.GetByIdAsync(3, It.IsAny<CancellationToken>())).ReturnsAsync(accessory);
        uow.Setup(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()))
            .Returns((Func<CancellationToken, Task> action, CancellationToken ct) => action(ct));
    }

    [Theory]
    [InlineData("PENDING", "PendingReview")]
    [InlineData("WAITING_PICKING", "Assigned")]
    [InlineData("OUTBOUND_CREATED", "Picking")]
    public async Task CancelKeepsHistoryAndRestoresReservedStockOnce(string handoverStatus, string outboundStatus)
    {
        handover.Status = handoverStatus;
        order.Status = outboundStatus;
        var currentUser = new Mock<ICurrentUserService>();
        currentUser.SetupGet(x => x.UserId).Returns(12);
        var handler = new CancelOrderHandoverCommandHandler(uow.Object, currentUser.Object);
        var result = await handler.Handle(new(1, " Hết hàng "), default);
        result.IsSuccess.Should().BeTrue();
        handover.Status.Should().Be("CANCELLED");
        handover.Notes.Should().Be("[CANCELLED_BY_USER_ID:12]\nLý do hủy: Hết hàng");
        handover.SaleStaffId.Should().Be(12);
        handover.UpdatedAt.Should().NotBe(default);
        order.Status.Should().Be("Cancelled");
        order.Items.Single().Instrument.Status.Should().Be("Available");
        accessory.StockQuantity.Should().Be(7);
        (await handler.Handle(new(1), default)).IsSuccess.Should().BeTrue();
        accessory.StockQuantity.Should().Be(7);
        handovers.Verify(x => x.DeleteAsync(It.IsAny<OrderHandover>(), It.IsAny<CancellationToken>()), Times.Never);
        uow.Verify(x => x.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task CancelAfterWarehouseInspectionKeepsRestockTaskVisibleForAssignee()
    {
        handover.Status = "OUTBOUND_CREATED";
        order.Status = "Inspected";
        order.AssignedTo = 27;
        order.Items.Single().Status = "pass";
        order.Items.Single().Instrument.Status = "Reserved";

        var result = await new CancelOrderHandoverCommandHandler(
            uow.Object, Mock.Of<ICurrentUserService>()).Handle(new(1, "Khách hủy"), default);

        result.IsSuccess.Should().BeTrue();
        order.Status.Should().Be("Cancelled");
        order.Items.Single().Status.Should().Be("restock_pending");
        order.Items.Single().Instrument.Status.Should().Be("AwaitingRestock");
        GetOutboundOrdersQueryHandler.Map(order).RestockPendingCount.Should().Be(1);
        order.AssignedTo.Should().Be(27);
    }

    [Fact]
    public async Task CancelKeepsPassedRepairedInstrumentInWarehouseRestockTask()
    {
        handover.Status = "OUTBOUND_CREATED";
        order.Status = "Inspected";
        order.AssignedTo = 27;
        order.Items.Single().Status = "pass";
        order.Items.Single().RepairOrderId = 9;
        order.Items.Single().Instrument.Status = "Reserved";
        repairOrders.Setup(x => x.GetByIdAsync(9, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new RepairOrder { RepairOrderId = 9, InstrumentId = 4, Status = "COMPLETED" });

        var result = await new CancelOrderHandoverCommandHandler(
            uow.Object, Mock.Of<ICurrentUserService>()).Handle(new(1, "Khách hủy"), default);

        result.IsSuccess.Should().BeTrue();
        order.Items.Single().Status.Should().Be("restock_pending");
        order.Items.Single().Instrument.Status.Should().Be("AwaitingRestock");
        GetOutboundOrdersQueryHandler.Map(order).RestockPendingCount.Should().Be(1);
    }

    [Fact]
    public void LegacyCancelledPassedItemIsExposedAsPendingRestockTask()
    {
        order.Status = "Cancelled";
        order.Items.Single().Status = "pass";

        GetOutboundOrdersQueryHandler.Map(order).RestockPendingCount.Should().Be(1);
    }

    [Theory]
    [InlineData("PendingDispatch")]
    [InlineData("Dispatched")]
    [InlineData("Completed")]
    [InlineData("Failed")]
    public async Task CannotCancelAfterWarehouseIssue(string status)
    {
        order.Status = status;
        var result = await new CancelOrderHandoverCommandHandler(uow.Object, Mock.Of<ICurrentUserService>()).Handle(new(1), default);
        result.StatusCode.Should().Be(409);
        accessory.StockQuantity.Should().Be(5);
        handover.Status.Should().Be("PENDING");
        uow.Verify(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task LegacyDeleteCannotHideAHandover()
    {
        handovers.Setup(x => x.GetByOutboundOrderIdAsync(2, It.IsAny<CancellationToken>())).ReturnsAsync(handover);
        var result = await new DeleteOutboundOrderCommandHandler(uow.Object).Handle(new(2), default);
        result.StatusCode.Should().Be(409);
        order.Status.Should().Be("PendingReview");
    }
}
