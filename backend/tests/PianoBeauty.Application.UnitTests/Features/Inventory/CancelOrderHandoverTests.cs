using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;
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
    private readonly OrderHandover handover = new()
    {
        OrderHandoverId = 1,
        HandoverCode = "BG-1",
        SaleStaffId = 12,
        CustomerName = "Customer",
        OutboundOrderId = 2,
        Status = "PENDING",
        Items = [new() { AccessoryId = 3, Quantity = 2 }]
    };
    private readonly OutboundOrder order = new()
    {
        OutboundOrderId = 2,
        OrderCode = "PXK-BG-1",
        Status = "PendingReview",
        Items = [new() { InstrumentId = 4, Instrument = new() { InstrumentId = 4, Status = "Reserved", Condition = "New" } }]
    };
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
    [InlineData(true, false, "CANCELLED")]
    [InlineData(true, true, "APPROVED")]
    [InlineData(false, false, "APPROVED")]
    public async Task SaleCancellationAppliesRepairMaterialRules(bool needsParts, bool received, string expected)
    {
        var repair = new RepairOrder
        {
            RepairOrderId = 9,
            InstrumentId = 4,
            Status = "APPROVED",
            IsMaterialsIssued = received
        };
        order.Items.Single().RepairOrderId = 9;
        repairOrders.Setup(x => x.GetByIdAsync(9, It.IsAny<CancellationToken>())).ReturnsAsync(repair);
        var parts = new Mock<IRepairPartRepository>();
        parts.Setup(x => x.GetAllAsync(null, 9, null, It.IsAny<CancellationToken>()))
            .ReturnsAsync(needsParts ? new List<RepairPart> { new() } : new List<RepairPart>());
        var result = await new CancelOrderHandoverCommandHandler(uow.Object,
            Mock.Of<ICurrentUserService>(), repairParts: parts.Object).Handle(new(1, "Khách hủy"), default);

        result.IsSuccess.Should().BeTrue();
        repair.Status.Should().Be(expected);
        order.Status.Should().Be("Cancelled");
        repair.Notes.Should().Contain("[REPAIR_SOURCE_CANCELLED]");
        if (expected != "CANCELLED")
        {
            repair.Notes.Should().Contain("[REPAIR_CONTINUE_AFTER_CANCELLATION]");
            order.Items.Single().Instrument.Status.Should().Be("Out-for-repair");
        }
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public async Task CannotCancelPendingHandoverWithoutReason(string? reason)
    {
        var handler = new CancelOrderHandoverCommandHandler(
            uow.Object,
            Mock.Of<ICurrentUserService>());

        var result = await handler.Handle(new(1, reason), default);

        result.StatusCode.Should().Be(400);
        handover.Status.Should().Be("PENDING");
        accessory.StockQuantity.Should().Be(5);
        uow.Verify(x => x.ExecuteInTransactionAsync(
            It.IsAny<Func<CancellationToken, Task>>(),
            It.IsAny<CancellationToken>()), Times.Never);
    }

    [Theory]
    [InlineData("PendingDispatch")]
    [InlineData("Dispatched")]
    [InlineData("Completed")]
    [InlineData("Failed")]
    public async Task CannotCancelAfterWarehouseIssue(string status)
    {
        order.Status = status;
        var handler = new CancelOrderHandoverCommandHandler(uow.Object, Mock.Of<ICurrentUserService>());

        var result = await handler.Handle(new(1, "Khách hủy"), default);
        result.StatusCode.Should().Be(409);
        accessory.StockQuantity.Should().Be(5);
        handover.Status.Should().Be("PENDING");
        uow.Verify(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Theory]
    [InlineData(true, false, "CANCELLED")]
    [InlineData(true, true, "APPROVED")]
    [InlineData(false, false, "APPROVED")]
    public async Task RemovingProductKeepsRepairHistoryAndExcludesItFromPicking(bool needsParts, bool received, string expected)
    {
        var repair = new RepairOrder
        {
            RepairOrderId = 9,
            InstrumentId = 4,
            Status = "APPROVED",
            IsMaterialsIssued = received
        };
        order.Items.Single().RepairOrderId = 9;
        repairOrders.Setup(x => x.GetByIdAsync(9, It.IsAny<CancellationToken>())).ReturnsAsync(repair);
        repairOrders.Setup(x => x.GetByInstrumentIdsAsync(It.IsAny<IEnumerable<long>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<RepairOrder> { repair });
        var parts = new Mock<IRepairPartRepository>();
        parts.Setup(x => x.GetAllAsync(null, 9, null, It.IsAny<CancellationToken>()))
            .ReturnsAsync(needsParts ? new List<RepairPart> { new() } : new List<RepairPart>());
        var actor = new Mock<ICurrentUserService>();
        actor.SetupGet(x => x.UserId).Returns(12);
        var result = await new UpdateOrderHandoverCommandHandler(uow.Object, actor.Object, parts.Object)
            .Handle(new(1, new UpdateOrderHandoverDto
            {
                CustomerName = "Customer",
                Items = [new() { AccessoryId = 3, Quantity = 2 }]
            }), default);

        result.IsSuccess.Should().BeTrue();
        repair.Status.Should().Be(expected);
        order.Items.Should().ContainSingle().Which.RepairOrderId.Should().Be(9);
        order.Items.Single().Notes.Should().Contain("[REMOVED_FROM_HANDOVER]");
        order.Items.Single().Status.Should().BeNull();
        handover.Items.Should().NotContain(item => item.InstrumentId == 4);
    }

    [Fact]
    public async Task UpdatingHandoverDoesNotMarkCompletedRepairAsPicked()
    {
        order.Status = "Picking";
        var item = order.Items.Single();
        item.RepairOrderId = 9;
        item.Status = "repair_pending_qa";
        item.Instrument.Condition = "Repaired";
        instruments.Setup(x => x.GetByIdAsync(4)).ReturnsAsync(item.Instrument);
        handover.Items.Add(new()
        {
            InstrumentId = 4,
            Quantity = 1
        });
        repairOrders.Setup(x => x.GetByInstrumentIdsAsync(It.IsAny<IEnumerable<long>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<RepairOrder> { new() { RepairOrderId = 9, InstrumentId = 4, Status = "COMPLETED" } });
        var actor = new Mock<ICurrentUserService>();
        actor.SetupGet(x => x.UserId).Returns(12);

        var result = await new UpdateOrderHandoverCommandHandler(uow.Object, actor.Object).Handle(new(1,
            new UpdateOrderHandoverDto
            {
                CustomerName = "Customer",
                Items = [
                new() { InstrumentId = 4, Quantity = 1 }, new() { AccessoryId = 3, Quantity = 2 }]
            }), default);

        result.IsSuccess.Should().BeTrue();
        item.Status.Should().BeNull();
        item.InventoryTransactionId.Should().BeNull();
    }

    [Fact]
    public async Task DeleteUnissuedOrderWithLegacyHandoverMarksItDeleted()
    {
        handovers.Setup(x => x.GetByOutboundOrderIdAsync(2, It.IsAny<CancellationToken>())).ReturnsAsync(handover);
        var result = await new DeleteOutboundOrderCommandHandler(uow.Object).Handle(new(2), default);
        result.StatusCode.Should().Be(200);
        order.Status.Should().Be("Deleted");
    }

    [Fact]
    public async Task RemovingNewPianoPreservesHistoryWithoutCountingItAsActiveStock()
    {
        repairOrders.Setup(x => x.GetByInstrumentIdsAsync(It.IsAny<IEnumerable<long>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<RepairOrder>());
        var actor = new Mock<ICurrentUserService>();
        actor.SetupGet(x => x.UserId).Returns(12);
        var result = await new UpdateOrderHandoverCommandHandler(uow.Object, actor.Object).Handle(new(1,
            new UpdateOrderHandoverDto { CustomerName = "Customer", Items = [new() { AccessoryId = 3, Quantity = 2 }] }), default);

        result.IsSuccess.Should().BeTrue();
        order.Items.Should().ContainSingle().Which.Notes.Should().Contain("[REMOVED_FROM_HANDOVER]");
        order.Items.Single().Instrument.Status.Should().Be("Available");
        handover.Items.Should().NotContain(item => item.InstrumentId.HasValue);
        GetOutboundOrdersQueryHandler.Map(order).ItemCount.Should().Be(0);
    }

    [Theory]
    [InlineData("COMPLETED", false, "Assigned")]
    [InlineData("IN_PROGRESS", false, "Assigned")]
    [InlineData("COMPLETED", true, "Assigned")]
    public async Task RemovingUsedPianoReleasesNewPianoAndAccessoriesUnlessAnotherActiveRepairRemains(
        string removedRepairStatus, bool anotherRepair, string expected)
    {
        handover.Status = "WAITING_PICKING";
        order.Status = "Assigned";
        orders.Setup(x => x.GetAllAsync(It.IsAny<CancellationToken>())).ReturnsAsync(new List<OutboundOrder> { order });
        var removed = order.Items.Single();
        removed.RepairOrderId = 9;
        var remaining = new Instrument { InstrumentId = 5, Condition = anotherRepair ? "Used" : "New", Status = "Reserved" };
        order.Items.Add(new()
        {
            InstrumentId = 5,
            Instrument = remaining,
            RepairOrderId = anotherRepair ? 10 : null
        });
        handover.Items.Add(new()
        {
            InstrumentId = 4,
            Quantity = 1
        });
        handover.Items.Add(new()
        {
            InstrumentId = 5,
            Quantity = 1
        });
        instruments.Setup(x => x.GetByIdAsync(5)).ReturnsAsync(remaining);
        var oldRepair = new RepairOrder { RepairOrderId = 9, InstrumentId = 4, Status = removedRepairStatus, IsMaterialsIssued = true };
        var repairs = new List<RepairOrder> { oldRepair };
        if (anotherRepair)
            repairs.Add(new()
            {
                RepairOrderId = 10,
                InstrumentId = 5,
                Status = "APPROVED"
            });
        repairOrders.Setup(x => x.GetByIdAsync(9, It.IsAny<CancellationToken>())).ReturnsAsync(oldRepair);
        repairOrders.Setup(x => x.GetByInstrumentIdsAsync(It.IsAny<IEnumerable<long>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(repairs);
        var actor = new Mock<ICurrentUserService>();
        actor.SetupGet(x => x.UserId).Returns(12);

        var result = await new UpdateOrderHandoverCommandHandler(uow.Object, actor.Object).Handle(new(1,
            new UpdateOrderHandoverDto
            {
                CustomerName = "Customer",
                Items = [
                new() { InstrumentId = 5, Quantity = 1 }, new() { AccessoryId = 3, Quantity = 2 }]
            }), default);

        result.IsSuccess.Should().BeTrue();
        order.Status.Should().Be(expected);
        handover.Status.Should().Be("WAITING_PICKING");
        removed.Notes.Should().Contain("[REMOVED_FROM_HANDOVER]");
        order.Items.Single(item => item.InstrumentId == 5).Status.Should().BeNull();
        handover.Items.Single(item => item.AccessoryId == 3).Notes.Should().BeNull();
    }
}
