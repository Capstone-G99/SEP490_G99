using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

public class OutboundLifecycleTests
{
    private readonly Mock<IUnitOfWork> uow = new();
    private readonly Mock<IOutboundOrderRepository> orders = new();
    private readonly Mock<IInstrumentRepository> instruments = new();
    private readonly Mock<IInventoryTransactionRepository> movements = new();
    private readonly Mock<ICurrentUserService> actor = new();
    public OutboundLifecycleTests()
    {
        uow.Setup(x => x.OutboundOrders).Returns(orders.Object); uow.Setup(x => x.Instruments).Returns(instruments.Object);
        uow.Setup(x => x.InventoryTransactions).Returns(movements.Object); actor.Setup(x => x.UserId).Returns(5);
        uow.Setup(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()))
            .Returns((Func<CancellationToken, Task> operation, CancellationToken ct) => operation(ct));
        movements.Setup(x => x.AddAsync(It.IsAny<InventoryTransaction>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((InventoryTransaction transaction, CancellationToken _) => { transaction.InventoryTransactionId = 1; return transaction; });
    }
    private static OutboundOrder Order(params string[] statuses) => new()
    {
        OutboundOrderId = 1, OrderCode = "OUT", Status = "Inspected", SalesChannel = "Retail", CreatedBy = 2,
        Items = statuses.Select((status, index) => new OutboundOrderItem { OutboundOrderItemId = index + 1, InstrumentId = index + 1,
            FromLocationId = 1, Status = status, SalePrice = 100, Instrument = new Instrument { InstrumentId = index + 1,
                InventoryNumber = $"INS-{index}", Condition = "New", Status = "Reserved", LocationId = 1, CurrentCostPrice = 40 } }).ToList()
    };
    private static UpdateOutboundOrderCommand Complete(string status = "Completed") => new(1, new UpdateOutboundOrderDto
        { OrderCode = "OUT", OutboundDate = DateTime.UtcNow, Status = status });

    [Theory]
    [InlineData("Completed")]
    [InlineData("completed")]
    public async Task CannotCompleteAnOrderContainingOnlyIncidents(string status)
    {
        var order = Order("missing", "damaged"); orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object).Handle(Complete(status), default);
        result.StatusCode.Should().Be(409); order.Status.Should().Be("Inspected");
        uow.Verify(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Theory]
    [InlineData("Retail", false)]
    [InlineData("Wholesale", false)]
    [InlineData("Unclassified", true)]
    [InlineData("Unclassified", false)]
    public async Task WarehouseApprovalDoesNotRequireSalesChannelOrSalePrices(string salesChannel, bool hasPrice)
    {
        var order = Order("pass", "damaged", "missing");
        order.SalesChannel = salesChannel;
        decimal? price = hasPrice ? 100m : null;
        foreach (var item in order.Items) item.SalePrice = price;
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);

        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object).Handle(Complete(), default);

        result.IsSuccess.Should().BeTrue();
        order.Status.Should().Be("PendingDispatch");
        order.DispatchOrder.Should().NotBeNull();
        order.DispatchOrder!.Status.Should().Be("PendingDispatch");
        order.DispatchOrder.PaymentStatus.Should().Be("Unpaid");
        order.SalesChannel.Should().Be(salesChannel);
        order.Items.Should().OnlyContain(i => i.SalePrice == price);
        order.Items.Count(i => i.WasIssued).Should().Be(1);
        order.Items.Single(i => i.Status == "pass").Instrument.Status.Should().Be("Dispatching");
        order.Items.Single(i => i.Status == "damaged").Instrument.Status.Should().Be("Out-for-repair");
        order.Items.Single(i => i.Status == "missing").Instrument.Status.Should().Be("Lost");
        movements.Verify(x => x.AddAsync(It.Is<InventoryTransaction>(t => t.TransactionType == "Outbound" && t.InstrumentId == 1), It.IsAny<CancellationToken>()), Times.Once);
        movements.Verify(x => x.AddAsync(It.Is<InventoryTransaction>(t => t.TransactionType == "Outbound" && t.InstrumentId != 1), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Theory]
    [InlineData("New", false)]
    [InlineData("Repaired", false)]
    [InlineData("Unrepairable", true)]
    public async Task ApprovalMarksIssuedInstrumentsAsDispatchingUntilDelivery(string condition, bool liquidation)
    {
        var order = Order("pass");
        order.IsLiquidation = liquidation;
        order.Items.Single().Instrument.Condition = condition;
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);

        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object).Handle(Complete(), default);

        result.IsSuccess.Should().BeTrue();
        order.DeliveredAt.Should().BeNull();
        var item = order.Items.Single();
        item.Instrument.Status.Should().Be("Dispatching");
        item.Instrument.Condition.Should().Be(condition);
        item.Instrument.LocationId.Should().BeNull();
        item.WasIssued.Should().BeTrue();
    }

    [Fact]
    public async Task DamagedInstrumentStaysInWarehouseAwaitingRepair()
    {
        var order = Order("pass", "damaged"); orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object).Handle(Complete(), default);
        result.IsSuccess.Should().BeTrue();
        var passed = order.Items.First(); passed.WasIssued.Should().BeTrue(); passed.CostPrice.Should().Be(40); passed.Instrument.Status.Should().Be("Dispatching");
        var damaged = order.Items.Last(); damaged.WasIssued.Should().BeFalse(); damaged.Instrument.Condition.Should().Be("Used");
        damaged.Instrument.Status.Should().Be("Out-for-repair"); damaged.Instrument.LocationId.Should().Be(1);
        movements.Verify(x => x.AddAsync(It.Is<InventoryTransaction>(t => t.TransactionType == "Adjustment" && t.PerformedBy == 5 && t.ToLocationId == 1), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task LostInstrumentNeverCountsAsAnIssuedSale()
    {
        var order = Order("pass", "missing"); orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object).Handle(Complete("completed"), default);
        result.IsSuccess.Should().BeTrue(); order.Status.Should().Be("PendingDispatch");
        var missing = order.Items.Last(); missing.Instrument.Status.Should().Be("Lost"); missing.Instrument.LocationId.Should().BeNull(); missing.WasIssued.Should().BeFalse();
        order.Items.Count(i => i.WasIssued).Should().Be(1);
    }

    [Fact]
    public async Task ReplacingAnIncidentRequiresWarehouseToPickAgain()
    {
        var order = Order("missing"); var original = order.Items.First(); original.Instrument.Status = "Lost"; original.InventoryTransactionId = 1;
        var replacement = new Instrument { InstrumentId = 2, InventoryNumber = "REPLACEMENT", Condition = "New", Status = "Available", LocationId = 1, ModelId = 1 };
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        instruments.Setup(x => x.GetByIdAsync(2)).ReturnsAsync(replacement);
        instruments.Setup(x => x.GetAllAsync()).ReturnsAsync([replacement]);
        uow.Setup(x => x.SaveChangesAsync(It.IsAny<CancellationToken>())).ReturnsAsync(() => { foreach (var item in order.Items.Where(i => i.OutboundOrderItemId == 0)) item.OutboundOrderItemId = 20; return 1; });
        var result = await new SwapOutboundOrderItemCommandHandler(uow.Object, actor.Object).Handle(new(1, new SwapOutboundOrderItemDto { TargetItemId = 1, ReplacementInstrumentId = 2 }), default);
        result.IsSuccess.Should().BeTrue(); order.Status.Should().Be("Assigned"); replacement.Status.Should().Be("Reserved");
        order.Items.Last().Status.Should().BeNull(); original.ReplacedByItemId.Should().Be(20); original.Instrument.Status.Should().Be("Lost");
    }

    [Fact]
    public async Task MixedResultsOnlyExportPassingInstruments()
    {
        var order = Order("pass", "damaged", "missing");
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);

        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object).Handle(Complete(), default);

        result.IsSuccess.Should().BeTrue();
        order.Items.Count(i => i.WasIssued).Should().Be(1);
        var damaged = order.Items.Single(i => i.Status == "damaged");
        damaged.Instrument.Condition.Should().Be("Used");
        damaged.Instrument.Status.Should().Be("Out-for-repair");
        damaged.Instrument.LocationId.Should().Be(damaged.FromLocationId);
        order.Items.Single(i => i.Status == "missing").Instrument.Status.Should().Be("Lost");
        movements.Verify(x => x.AddAsync(It.Is<InventoryTransaction>(t => t.TransactionType == "Outbound" && t.InstrumentId == 1), It.IsAny<CancellationToken>()), Times.Once);
        movements.Verify(x => x.AddAsync(It.Is<InventoryTransaction>(t => t.TransactionType == "Outbound" && t.InstrumentId != 1), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Theory]
    [InlineData("New", "damaged", "Out-for-repair", "Adjustment")]
    [InlineData("Repaired", "damaged", "Out-for-repair", "Adjustment")]
    [InlineData("Đã sửa chữa", "damaged", "Out-for-repair", "Adjustment")]
    [InlineData("New", "missing", "Lost", "Loss")]
    [InlineData("Repaired", "missing", "Lost", "Loss")]
    public async Task ReplacingAnIncidentRecordsItsWarehouseOutcome(string condition, string status, string instrumentStatus, string movementType)
    {
        var order = Order(status);
        var original = order.Items.Single();
        original.Instrument.Condition = condition;
        var replacement = new Instrument { InstrumentId = 2, InventoryNumber = "REPLACEMENT", Condition = condition == "New" ? "New" : "Repaired", Status = "Available", LocationId = 2 };
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        instruments.Setup(x => x.GetByIdAsync(2)).ReturnsAsync(replacement);
        instruments.Setup(x => x.GetAllAsync()).ReturnsAsync([replacement]);
        uow.Setup(x => x.SaveChangesAsync(It.IsAny<CancellationToken>())).ReturnsAsync(() =>
        {
            foreach (var item in order.Items.Where(i => i.OutboundOrderItemId == 0)) item.OutboundOrderItemId = 20;
            return 1;
        });

        var result = await new SwapOutboundOrderItemCommandHandler(uow.Object, actor.Object).Handle(new(1,
            new SwapOutboundOrderItemDto { TargetItemId = 1, ReplacementInstrumentId = 2, Reason = "Sự cố kiểm hàng" }), default);

        result.IsSuccess.Should().BeTrue();
        original.Instrument.Status.Should().Be(instrumentStatus);
        result.Data!.AllItems.Single(i => i.OutboundOrderItemId == original.OutboundOrderItemId).InstrumentStatus.Should().Be(instrumentStatus);
        original.WasIssued.Should().BeFalse();
        original.InventoryTransactionId.Should().NotBeNull();
        original.ReplacedByItemId.Should().Be(20);
        if (status == "damaged")
        {
            original.Instrument.Condition.Should().Be("Used");
            original.Instrument.LocationId.Should().Be(original.FromLocationId);
        }
        else original.Instrument.LocationId.Should().BeNull();
        movements.Verify(x => x.AddAsync(It.Is<InventoryTransaction>(t => t.TransactionType == movementType && t.InstrumentId == 1 && t.PerformedBy == 5), It.IsAny<CancellationToken>()), Times.Once);
        movements.Verify(x => x.AddAsync(It.Is<InventoryTransaction>(t => t.TransactionType == "Outbound"), It.IsAny<CancellationToken>()), Times.Never);
        replacement.Status.Should().Be("Reserved");
        order.Status.Should().Be("Assigned");
        order.Items.Last().Status.Should().BeNull();
    }

    [Fact]
    public async Task ApprovalCannotChangeIncidentToPassingToBypassMinimum()
    {
        var order = Order("missing", "damaged");
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var command = Complete() with { Dto = new UpdateOutboundOrderDto
        {
            OrderCode = "OUT", Status = "Completed", Items = [new() { OutboundOrderItemId = 1, Status = "pass" }]
        } };

        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object).Handle(command, default);

        result.StatusCode.Should().Be(409);
        order.Items.First().Status.Should().Be("missing");
        uow.Verify(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Theory]
    [InlineData("", 409)]
    [InlineData("pass", 200)]
    public async Task WarehouseMustInspectEveryItemBeforeSendingResults(string status, int expectedCode)
    {
        var order = Order(status, "missing");
        order.Status = "Picking";
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);

        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object).Handle(Complete("Inspected"), default);

        result.StatusCode.Should().Be(expectedCode);
        if (expectedCode == 409) order.Status.Should().Be("Picking");
        else order.Status.Should().Be("Inspected");
    }

    [Theory]
    [InlineData("Assigned")]
    [InlineData("Picking")]
    public async Task CannotReplaceAnInstrumentBeforeWarehouseSendsResults(string status)
    {
        var order = Order("damaged");
        order.Status = status;
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);

        var result = await new SwapOutboundOrderItemCommandHandler(uow.Object, actor.Object).Handle(new(1,
            new SwapOutboundOrderItemDto { TargetItemId = 1, ReplacementInstrumentId = 2 }), default);

        result.StatusCode.Should().Be(409);
        order.Items.Single().Instrument.Status.Should().Be("Reserved");
        uow.Verify(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task OwnerCanReplaceMultipleIncidentsBeforeWarehouseInspectsAllReplacements()
    {
        var order = Order("damaged", "missing");
        var originalItems = order.Items.ToArray();
        var replacements = new[]
        {
            new Instrument { InstrumentId = 3, InventoryNumber = "REPLACE-3", Condition = "New", Status = "Available", LocationId = 1 },
            new Instrument { InstrumentId = 4, InventoryNumber = "REPLACE-4", Condition = "New", Status = "Available", LocationId = 1 }
        };
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        foreach (var replacement in replacements)
            instruments.Setup(x => x.GetByIdAsync(replacement.InstrumentId)).ReturnsAsync(replacement);
        instruments.Setup(x => x.GetAllAsync()).ReturnsAsync(replacements);
        long nextId = 20;
        uow.Setup(x => x.SaveChangesAsync(It.IsAny<CancellationToken>())).ReturnsAsync(() =>
        {
            foreach (var item in order.Items.Where(i => i.OutboundOrderItemId == 0)) item.OutboundOrderItemId = nextId++;
            return 1;
        });
        var handler = new SwapOutboundOrderItemCommandHandler(uow.Object, actor.Object);

        var first = await handler.Handle(new(1, new SwapOutboundOrderItemDto { TargetItemId = 1, ReplacementInstrumentId = 3 }), default);
        first.IsSuccess.Should().BeTrue();
        order.Status.Should().Be("Assigned");

        var second = await handler.Handle(new(1, new SwapOutboundOrderItemDto { TargetItemId = 2, ReplacementInstrumentId = 4 }), default);
        second.IsSuccess.Should().BeTrue();
        order.Status.Should().Be("Assigned");
        originalItems.Select(i => i.ReplacedByItemId).Should().BeEquivalentTo(new long?[] { 20, 21 });
        originalItems[0].Instrument.Status.Should().Be("Out-for-repair");
        originalItems[1].Instrument.Status.Should().Be("Lost");
        replacements.Should().OnlyContain(i => i.Status == "Reserved");
        var activeItems = order.Items.Where(i => !i.ReplacedByItemId.HasValue).ToArray();
        activeItems.Should().HaveCount(2).And.OnlyContain(i => i.Status == null && !i.WasIssued);

        var update = new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object);
        (await update.Handle(Complete(), default)).StatusCode.Should().Be(409);
        order.Status.Should().Be("Assigned");

        await update.Handle(Complete("Picking"), default);
        foreach (var item in activeItems) item.SalePrice = 100;
        var inspection = new UpdateOutboundOrderCommand(1, new UpdateOutboundOrderDto
        {
            OrderCode = "OUT", Status = "Inspected", Items = activeItems.Select(i => new UpdateOutboundOrderItemDto
                { OutboundOrderItemId = i.OutboundOrderItemId, Status = "pass" }).ToList()
        });
        (await update.Handle(inspection, default)).IsSuccess.Should().BeTrue();
        (await update.Handle(Complete(), default)).IsSuccess.Should().BeTrue();
        order.Items.Count(i => i.WasIssued).Should().Be(2);
        originalItems.Should().OnlyContain(i => !i.WasIssued);
    }

    [Theory]
    [InlineData("Unrepairable", "damaged", 400)]
    [InlineData("Không thể sửa chữa", "damaged", 400)]
    [InlineData("Unrepairable", "pass", 200)]
    [InlineData("Unrepairable", "missing", 200)]
    public async Task DisposalInspectionOnlyAllowsPassingOrMissing(string condition, string inspection, int expectedCode)
    {
        var order = Order("");
        order.Status = "Picking";
        order.Items.Single().Instrument.Condition = condition;
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var command = new UpdateOutboundOrderCommand(1, new UpdateOutboundOrderDto
        {
            OrderCode = "OUT", Status = "Inspected", Items = [new() { OutboundOrderItemId = 1, Status = inspection }]
        });

        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object).Handle(command, default);

        result.StatusCode.Should().Be(expectedCode);
        order.Status.Should().Be(expectedCode == 200 ? "Inspected" : "Picking");
    }

    [Theory]
    [InlineData("Inspected")]
    [InlineData("Completed")]
    public async Task CannotSubmitOrApproveStoredDamagedDisposalResult(string status)
    {
        var order = Order("pass", "damaged");
        order.Items.Last().Instrument.Condition = "Unrepairable";
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);

        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object).Handle(Complete(status), default);

        result.StatusCode.Should().Be(400);
        uow.Verify(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
    }
}
