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
        var repairOrders = new Mock<IRepairOrderRepository>();
        repairOrders.Setup(r => r.GetByInstrumentIdsAsync(It.IsAny<IEnumerable<long>>(), default)).ReturnsAsync([]);
        uow.SetupGet(u => u.RepairOrders).Returns(repairOrders.Object);
        uow.Setup(x => x.OutboundOrders).Returns(orders.Object);
        uow.Setup(x => x.Instruments).Returns(instruments.Object);
        uow.Setup(x => x.InventoryTransactions).Returns(movements.Object);
        actor.Setup(x => x.UserId).Returns(5);
        var locations = new Mock<IWarehouseLocationRepository>();
        locations.Setup(x => x.GetOrCreatePickingWorkspaceAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync(new WarehouseLocation { LocationId = 99, LocationCode = "WORK_PICKING", LocationType = WarehouseLocation.PickingWorkspaceType, IsActive = true });
        uow.SetupGet(x => x.WarehouseLocations).Returns(locations.Object);
        uow.Setup(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()))
            .Returns((Func<CancellationToken, Task> operation, CancellationToken ct) => operation(ct));
        movements.Setup(x => x.AddAsync(It.IsAny<InventoryTransaction>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((InventoryTransaction transaction, CancellationToken _) => { transaction.InventoryTransactionId = 1; return transaction; });
    }
    private static OutboundOrder Order(params string[] statuses) => new()
    {
        OutboundOrderId = 1,
        OrderCode = "OUT",
        Status = "Inspected",
        SalesChannel = "Retail",
        CreatedBy = 2,
        Items = statuses
            .Select((status, index) => new OutboundOrderItem
        {
            OutboundOrderItemId = index + 1,
            InstrumentId = index + 1,
            FromLocationId = 1,
            Status = status,
            SalePrice = 100,
            Instrument = new Instrument
            {
                InstrumentId = index + 1,
                InventoryNumber = $"INS-{index}",
                Condition = "New",
                Status = "Reserved",
                LocationId = 1,
                CurrentCostPrice = 40
            }
        })
            .ToList()
    };
    private static UpdateOutboundOrderCommand Complete(string status = "Completed") => new(1, new UpdateOutboundOrderDto
    {
        OrderCode = "OUT",
        OutboundDate = DateTime.UtcNow,
        Status = status
    });

    [Fact]
    public async Task PickingMovesInstrumentToPickingWorkspaceAndPreservesOriginalLocation()
    {
        var order = Order("");
        order.Status = "Picking";
        order.AssignedTo = 5;
        var item = order.Items.Single();
        orders.Setup(repo => repo.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var users = new Mock<IUserRepository>();
        users.Setup(repo => repo.GetByIdAsync(5, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new User { UserId = 5, Role = new Role { RoleCode = "WAREHOUSE_STAFF" } });

        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object, users.Object).Handle(new(1,
            new UpdateOutboundOrderDto { OrderCode = "OUT", Status = "Inspected", Items = [new() { OutboundOrderItemId = 1, Status = "pass" }] }), default);

        result.IsSuccess.Should().BeTrue();
        item.FromLocationId.Should().Be(1);
        item.Instrument.LocationId.Should().Be(99);
        movements.Verify(repo => repo.AddAsync(It.Is<InventoryTransaction>(movement => movement.TransactionType == "PickingCompleted"
            && movement.FromLocationId == 1 && movement.ToLocationId == 99), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Theory]
    [InlineData("SALE_STAFF", true)]
    [InlineData("WAREHOUSE_STAFF", false)]
    public async Task ProductChangeNotificationMarkerRecordsOnlySaleChanges(string role, bool expected)
    {
        var order = Order("", "");
        order.Status = "Picking";
        order.AssignedTo = 5;
        orders.Setup(repo => repo.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var users = new Mock<IUserRepository>();
        users.Setup(repo => repo.GetByIdAsync(5, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new User { UserId = 5, Role = new Role { RoleCode = role } });

        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object, users.Object).Handle(new(1,
            new UpdateOutboundOrderDto { OrderCode = "OUT", Status = "Picking", InstrumentIds = [1] }), default);

        result.IsSuccess.Should().BeTrue();
        var marker = PianoBeauty.Application.Features.Inventory.Queries.GetOutboundOrdersQueryHandler.Map(order).SaleProductsUpdatedAt;
        if (expected)
            marker.Should().NotBeNullOrWhiteSpace();
        else
            marker.Should().BeNull();
    }

    [Fact]
    public async Task SaleSavingUnchangedProductsDoesNotCreateProductUpdateMarker()
    {
        var order = Order("", "");
        order.Status = "Picking";
        order.AssignedTo = 5;
        orders.Setup(repo => repo.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var users = new Mock<IUserRepository>();
        users.Setup(repo => repo.GetByIdAsync(5, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new User { UserId = 5, Role = new Role { RoleCode = "SALE_STAFF" } });

        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object, users.Object).Handle(new(1,
            new UpdateOutboundOrderDto { OrderCode = "OUT", Status = "Picking", InstrumentIds = [1, 2] }), default);

        result.IsSuccess.Should().BeTrue();
        PianoBeauty.Application.Features.Inventory.Queries.GetOutboundOrdersQueryHandler.Map(order).SaleProductsUpdatedAt.Should().BeNull();
    }

    [Fact]
    public async Task RemovingPickedPianoKeepsWarehouseRestockPendingUntilConfirmation()
    {
        var order = Order("pass", "pass");
        order.AssignedTo = 5;
        orders.Setup(repo => repo.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);

        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object).Handle(new(1,
            new UpdateOutboundOrderDto { OrderCode = "OUT", Status = "Inspected", InstrumentIds = [1] }), default);

        result.IsSuccess.Should().BeTrue();
        var removed = order.Items.Single(item => item.InstrumentId == 2);
        removed.Status.Should().Be("restock_pending");
        removed.Instrument.Status.Should().Be("Reserved");
        removed.Notes.Should().Contain("[REMOVED_FROM_HANDOVER]");
        PianoBeauty.Application.Features.Inventory.Queries.GetOutboundOrdersQueryHandler.Map(order).RestockPendingCount.Should().Be(1);
        order.AssignedTo.Should().Be(5);
    }

    [Fact]
    public async Task SaleAddingPianoWhilePickingReturnsOrderToWaitingPicking()
    {
        var order = Order("");
        order.Status = "Picking";
        order.AssignedTo = 5;
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var repairs = new Mock<IRepairOrderRepository>();
        repairs.Setup(x => x.GetByInstrumentIdsAsync(It.IsAny<IEnumerable<long>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(Array.Empty<RepairOrder>());
        uow.Setup(x => x.RepairOrders).Returns(repairs.Object);
        instruments.Setup(x => x.GetByIdAsync(2)).ReturnsAsync(new Instrument
        {
            InstrumentId = 2,
            InventoryNumber = "INS-2",
            Condition = "New",
            Status = "Available",
            LocationId = 1
        });

        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object).Handle(new(1,
            new UpdateOutboundOrderDto { OrderCode = "OUT", Status = "Picking", InstrumentIds = [1, 2] }), default);

        result.IsSuccess.Should().BeTrue();
        order.Status.Should().Be("Assigned");
        order.AssignedTo.Should().Be(5);
    }

    [Fact]
    public async Task SaleAddingPianoAfterPickingPreservesAssigneesAndCompletedRepair()
    {
        var order = Order("pass");
        order.Status = "Inspected";
        order.AssignedTo = 5;
        var pickedItem = order.Items.Single();
        pickedItem.Instrument.Condition = "Used";
        pickedItem.RepairOrderId = 9;
        pickedItem.InventoryTransactionId = 10;
        var completedRepair = new RepairOrder { RepairOrderId = 9, TechnicianId = 7, Status = "COMPLETED" };
        var repairs = new Mock<IRepairOrderRepository>();
        repairs.Setup(repo => repo.GetByIdAsync(9, It.IsAny<CancellationToken>())).ReturnsAsync(completedRepair);
        repairs.Setup(repo => repo.AddAsync(It.IsAny<RepairOrder>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((RepairOrder repair, CancellationToken _) => { repair.RepairOrderId = 20; return repair; });
        uow.Setup(unit => unit.RepairOrders).Returns(repairs.Object);
        orders.Setup(repo => repo.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        instruments.Setup(repo => repo.GetByIdAsync(2)).ReturnsAsync(new Instrument
        {
            InstrumentId = 2,
            InventoryNumber = "INS-2",
            Condition = "Used",
            Status = "Available",
            LocationId = 1
        });

        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object).Handle(new(1,
            new UpdateOutboundOrderDto { OrderCode = "OUT", Status = "Inspected", InstrumentIds = [1, 2] }), default);

        result.IsSuccess.Should().BeTrue();
        order.Status.Should().Be("Assigned");
        order.AssignedTo.Should().Be(5);
        order.Items.Single(item => item.InstrumentId == 1).RepairOrderId.Should().Be(9);
        order.Items.Single(item => item.InstrumentId == 1).Status.Should().Be("pass");
        repairs.Verify(repo => repo.AddAsync(It.Is<RepairOrder>(repair => repair.InstrumentId == 2 && repair.TechnicianId == 7), It.IsAny<CancellationToken>()), Times.Once);
        repairs.Verify(repo => repo.AddAsync(It.Is<RepairOrder>(repair => repair.InstrumentId == 1), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task SaleRemovingPianoWhilePickingKeepsCurrentStatus()
    {
        var order = Order("", "");
        order.Status = "Picking";
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var repairs = new Mock<IRepairOrderRepository>();
        repairs.Setup(x => x.GetByInstrumentIdsAsync(It.IsAny<IEnumerable<long>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(Array.Empty<RepairOrder>());
        uow.Setup(x => x.RepairOrders).Returns(repairs.Object);

        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object).Handle(new(1,
            new UpdateOutboundOrderDto { OrderCode = "OUT", Status = "Picking", InstrumentIds = [1] }), default);

        result.IsSuccess.Should().BeTrue();
        order.Status.Should().Be("Picking");
    }

    [Fact]
    public async Task SaleRemovingPianoBeforeOwnerAssignmentKeepsWaitingPicking()
    {
        var order = Order("", "");
        order.Status = "Assigned";
        order.AssignedTo = null;
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var repairs = new Mock<IRepairOrderRepository>();
        repairs.Setup(x => x.GetByInstrumentIdsAsync(It.IsAny<IEnumerable<long>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(Array.Empty<RepairOrder>());
        uow.Setup(x => x.RepairOrders).Returns(repairs.Object);

        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object).Handle(new(1,
            new UpdateOutboundOrderDto { OrderCode = "OUT", Status = "Assigned", InstrumentIds = [1] }), default);

        result.IsSuccess.Should().BeTrue();
        order.Status.Should().Be("Assigned");
        order.AssignedTo.Should().BeNull();
    }

    [Theory]
    [InlineData(true, false, "CANCELLED")]
    [InlineData(true, true, "APPROVED")]
    [InlineData(false, false, "APPROVED")]
    public async Task RemovingAnInstrumentViaOutboundUpdateAppliesRepairCancellation(bool needsParts, bool received, string expected)
    {
        var order = Order("", "");
        order.Status = "Assigned";
        order.AssignedTo = 5;
        order.Items.Last().RepairOrderId = 9;
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var repair = new RepairOrder { RepairOrderId = 9, Status = "APPROVED", IsMaterialsIssued = received };
        var repairs = new Mock<IRepairOrderRepository>();
        repairs.Setup(x => x.GetByIdAsync(9, It.IsAny<CancellationToken>())).ReturnsAsync(repair);
        repairs.Setup(x => x.GetByInstrumentIdsAsync(It.IsAny<IEnumerable<long>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<RepairOrder> { repair });
        uow.Setup(x => x.RepairOrders).Returns(repairs.Object);
        var parts = new Mock<IRepairPartRepository>();
        parts.Setup(x => x.GetAllAsync(null, 9, null, default))
            .ReturnsAsync(needsParts ? new List<RepairPart> { new() } : new List<RepairPart>());

        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object, repairParts: parts.Object)
            .Handle(new(1, new UpdateOutboundOrderDto { OrderCode = "OUT", Status = "Assigned", InstrumentIds = [1] }), default);

        result.IsSuccess.Should().BeTrue();
        repair.Status.Should().Be(expected);
        var removed = order.Items.Single(item => item.InstrumentId == 2);
        removed.RepairOrderId.Should().Be(9);
        removed.Notes.Should().Contain("[REMOVED_FROM_HANDOVER]");
    }

    [Theory]
    [InlineData("Completed")]
    [InlineData("completed")]
    public async Task CannotCompleteAnOrderContainingOnlyIncidents(string status)
    {
        var order = Order("missing", "damaged");
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object).Handle(Complete(status), default);
        result.StatusCode.Should().Be(409);
        order.Status.Should().Be("Inspected");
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
        foreach (var item in order.Items)
            item.SalePrice = price;
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);

        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object).Handle(Complete(), default);

        result.IsSuccess.Should().BeTrue();
        order.Status.Should().Be("PendingDispatch");
        order.DispatchOrder.Should().NotBeNull();
        order.DispatchOrder!.Status.Should().Be("PendingDispatch");
        order.DispatchOrder.DispatchedAt.Should().BeNull();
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
        var order = Order("pass", "damaged");
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object).Handle(Complete(), default);
        result.IsSuccess.Should().BeTrue();
        var passed = order.Items.First();
        passed.WasIssued.Should().BeTrue();
        passed.CostPrice.Should().Be(40);
        passed.Instrument.Status.Should().Be("Dispatching");
        var damaged = order.Items.Last();
        damaged.WasIssued.Should().BeFalse();
        damaged.Instrument.Condition.Should().Be("Used");
        damaged.Instrument.Status.Should().Be("Out-for-repair");
        damaged.Instrument.LocationId.Should().Be(1);
        movements.Verify(x => x.AddAsync(It.Is<InventoryTransaction>(t => t.TransactionType == "Adjustment" && t.PerformedBy == 5 && t.ToLocationId == 1), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task LostInstrumentNeverCountsAsAnIssuedSale()
    {
        var order = Order("pass", "missing");
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object).Handle(Complete("completed"), default);
        result.IsSuccess.Should().BeTrue();
        order.Status.Should().Be("PendingDispatch");
        var missing = order.Items.Last();
        missing.Instrument.Status.Should().Be("Lost");
        missing.Instrument.LocationId.Should().BeNull();
        missing.WasIssued.Should().BeFalse();
        order.Items.Count(i => i.WasIssued).Should().Be(1);
    }

    [Fact]
    public async Task ReplacingAnIncidentRequiresWarehouseToPickAgain()
    {
        var order = Order("missing");
        var original = order.Items.First();
        original.Instrument.Status = "Lost";
        original.InventoryTransactionId = 1;
        var replacement = new Instrument { InstrumentId = 2, InventoryNumber = "REPLACEMENT", Condition = "New", Status = "Available", LocationId = 1, ModelId = 1 };
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        instruments.Setup(x => x.GetByIdAsync(2)).ReturnsAsync(replacement);
        instruments.Setup(x => x.GetAllAsync()).ReturnsAsync([replacement]);
        uow.Setup(x => x.SaveChangesAsync(It.IsAny<CancellationToken>())).ReturnsAsync(() => { foreach (var item in order.Items.Where(i => i.OutboundOrderItemId == 0)) item.OutboundOrderItemId = 20; return 1; });
        var result = await new SwapOutboundOrderItemCommandHandler(uow.Object, actor.Object).Handle(new(1, new SwapOutboundOrderItemDto { TargetItemId = 1, ReplacementInstrumentId = 2 }), default);
        result.IsSuccess.Should().BeTrue();
        order.Status.Should().Be("Assigned");
        replacement.Status.Should().Be("Reserved");
        order.Items.Last().Status.Should().BeNull();
        original.ReplacedByItemId.Should().Be(20);
        original.Instrument.Status.Should().Be("Lost");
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
    public async Task ReplacingAnIncidentRecordsItsWarehouseOutcome(
        string condition,
        string status,
        string instrumentStatus,
        string movementType)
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
            foreach (var item in order.Items.Where(i => i.OutboundOrderItemId == 0))
                item.OutboundOrderItemId = 20;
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
        else
            original.Instrument.LocationId.Should().BeNull();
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
        var command = Complete() with
        {
            Dto = new UpdateOutboundOrderDto
            {
                OrderCode = "OUT",
                Status = "Completed",
                Items = [new() { OutboundOrderItemId = 1, Status = "pass" }]
            }
        };

        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object).Handle(command, default);

        result.StatusCode.Should().Be(409);
        order.Items.First().Status.Should().Be("missing");
        uow.Verify(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Theory]
    [InlineData("", "Picking")]
    [InlineData("pass", "Inspected")]
    public async Task SubmittingPartialInspectionKeepsOrderInPicking(string status, string expectedStatus)
    {
        var order = Order(status, "missing");
        order.Status = "Picking";
        orders.Setup(x => x.GetByIdAsync(1, default)).ReturnsAsync(order);

        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object).Handle(Complete("Inspected"), default);

        result.StatusCode.Should().Be(200);
        order.Status.Should().Be(expectedStatus);
        order.DispatchOrder.Should().BeNull();
    }

    [Theory]
    [InlineData("COMPLETED", "pass", 200)]
    [InlineData("COMPLETED", "unrepairable", 409)]
    [InlineData("INSPECTING", "pass", 409)]
    [InlineData("PENDING_REVIEW", "pass", 409)]
    public async Task PickingCompletedRepairWithPartsDoesNotReviseTheRepairReport(
        string repairStatus, string inspection, int expectedCode)
    {
        var order = Order("repair_inspecting");
        order.Status = "Picking";
        var item = order.Items.Single();
        item.RepairOrderId = 10;
        item.Instrument.Condition = "Used";
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        var repair = new RepairOrder
        {
            RepairOrderId = 10,
            InstrumentId = item.InstrumentId,
            Status = repairStatus,
            Notes = "Báo cáo kiểm định chuẩn bị xuất kho: Đạt (kèm linh kiện)."
        };
        var repairs = new Mock<IRepairOrderRepository>();
        repairs.Setup(x => x.GetByIdAsync(10, It.IsAny<CancellationToken>())).ReturnsAsync(repair);
        uow.Setup(x => x.RepairOrders).Returns(repairs.Object);
        var parts = new Mock<IRepairPartRepository>();
        parts.Setup(x => x.GetAllAsync(null, 10, null, default))
            .ReturnsAsync(new[] { new RepairPart { RepairPartId = 20 } });
        var command = new UpdateOutboundOrderCommand(1, new UpdateOutboundOrderDto
        {
            OrderCode = "OUT",
            Status = "Inspected",
            Items = [new() { OutboundOrderItemId = item.OutboundOrderItemId, Status = inspection }]
        });

        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object, repairParts: parts.Object)
            .Handle(command, default);

        result.StatusCode.Should().Be(expectedCode);
        order.Status.Should().Be(expectedCode == 200 ? "Inspected" : "Picking");
        item.Status.Should().Be(expectedCode == 200 ? "pass" : "repair_inspecting");
        repair.Status.Should().Be(repairStatus);
        repair.Notes.Should().Be("Báo cáo kiểm định chuẩn bị xuất kho: Đạt (kèm linh kiện).");
        repairs.Verify(x => x.UpdateAsync(It.IsAny<RepairOrder>(), It.IsAny<CancellationToken>()), Times.Never);
        parts.Verify(x => x.UpdateAndRecalculateAsync(It.IsAny<RepairPart>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Theory]
    [InlineData(true, "Inspected")]
    [InlineData(false, "Picking")]
    public async Task InspectionCompletionOnlyRequiresActiveAccessoryRows(bool reportActiveAccessory, string expectedStatus)
    {
        var order = Order("pass");
        order.Status = "Picking";
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        order.WorkflowData = """[ACCESSORY_ITEMS:[{"accessoryId":10,"quantity":2}]:ACCESSORY_ITEMS]""";
        var command = new UpdateOutboundOrderCommand(1, new UpdateOutboundOrderDto
        {
            OrderCode = "OUT",
            Status = "Inspected",
            AccessoryItems = reportActiveAccessory
                ? [new() { OrderHandoverItemId = 10, Status = "pass", AvailableQuantity = 2 }]
                : []
        });

        var result = await new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object).Handle(command, default);

        result.IsSuccess.Should().BeTrue();
        result.Data!.Status.Should().Be(expectedStatus);
        order.Status.Should().Be(expectedStatus);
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
            foreach (var item in order.Items.Where(i => i.OutboundOrderItemId == 0))
                item.OutboundOrderItemId = nextId++;
            return 1;
        });
        var handler = new SwapOutboundOrderItemCommandHandler(uow.Object, actor.Object);

        var first = await handler.Handle(new(1, new SwapOutboundOrderItemDto { TargetItemId = 1, ReplacementInstrumentId = 3 }), default);
        first.IsSuccess.Should().BeTrue();
        order.Status.Should().Be("Assigned");

        var second = await handler.Handle(new(1, new SwapOutboundOrderItemDto { TargetItemId = 2, ReplacementInstrumentId = 4 }), default);
        second.IsSuccess.Should().BeTrue();
        order.Status.Should().Be("Assigned");
        originalItems
            .Select(i => i.ReplacedByItemId)
            .Should()
            .BeEquivalentTo(new long?[] { 20, 21 });
        originalItems[0].Instrument.Status.Should().Be("Out-for-repair");
        originalItems[1].Instrument.Status.Should().Be("Lost");
        replacements.Should().OnlyContain(i => i.Status == "Reserved");
        var activeItems = order.Items.Where(i => !i.ReplacedByItemId.HasValue).ToArray();
        activeItems.Should().HaveCount(2).And.OnlyContain(i => i.Status == null && !i.WasIssued);

        var update = new UpdateOutboundOrderCommandHandler(uow.Object, actor.Object);
        (await update.Handle(Complete(), default)).StatusCode.Should().Be(409);
        order.Status.Should().Be("Assigned");

        await update.Handle(Complete("Picking"), default);
        foreach (var item in activeItems)
            item.SalePrice = 100;
        var inspection = new UpdateOutboundOrderCommand(1, new UpdateOutboundOrderDto
        {
            OrderCode = "OUT",
            Status = "Inspected",
            Items = activeItems
                .Select(i => new UpdateOutboundOrderItemDto
            {
                OutboundOrderItemId = i.OutboundOrderItemId,
                Status = "pass"
            })
                .ToList()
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
            OrderCode = "OUT",
            Status = "Inspected",
            Items = [new() { OutboundOrderItemId = 1, Status = inspection }]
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
