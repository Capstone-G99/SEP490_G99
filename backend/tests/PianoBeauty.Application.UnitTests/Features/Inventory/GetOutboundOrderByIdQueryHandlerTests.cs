using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

public sealed class GetOutboundOrderByIdQueryHandlerTests
{
    private readonly Mock<IOutboundOrderRepository> _orders = new();
    private readonly Mock<IRepairOrderRepository> _repairs = new();
    private readonly Mock<IRepairPartRepository> _parts = new();
    private readonly Mock<IOrderHandoverRepository> _handovers = new();
    private readonly GetOutboundOrderByIdQueryHandler _handler;

    public GetOutboundOrderByIdQueryHandlerTests()
    {
        _handler = new(_orders.Object, _repairs.Object, _parts.Object, _handovers.Object);
    }

    [Fact]
    public async Task Handle_WhenOrderDoesNotExist_ReturnsNotFound()
    {
        _orders.Setup(x => x.GetByIdAsync(999, It.IsAny<CancellationToken>()))
            .ReturnsAsync((OutboundOrder?)null);

        var result = await _handler.Handle(new(999), default);

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(404);
        result.Error.Should().Be("Không tìm thấy đơn xuất kho");
        _repairs.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task Handle_WhenOrderExists_ReturnsMappedDetail()
    {
        var order = OrderWithItems(new OutboundOrderItem
        {
            OutboundOrderItemId = 10,
            InstrumentId = 101,
            Instrument = Instrument(101, "INV-101", "New"),
            Status = "pass"
        });
        ArrangeCommon(order);

        var result = await _handler.Handle(new(1), default);

        result.IsSuccess.Should().BeTrue();
        result.Data.Should().NotBeNull();
        result.Data!.OrderCode.Should().Be("PXK-001");
        result.Data.ItemCount.Should().Be(1);
        result.Data.Items.Should().ContainSingle(x => x.InstrumentId == 101 && x.Status == "pass");
    }

    [Fact]
    public async Task Handle_WhenCancelled_ReturnsStoredCancellationReason()
    {
        var order = OrderWithItems();
        order.Status = "Cancelled";
        order.WorkflowData = "[SALE_NOTES:Lý do hủy đơn: Khách đổi ý:SALE_NOTES]";
        ArrangeCommon(order);

        var result = await _handler.Handle(new(1), default);

        result.Data!.CancellationReason.Should().Be("Khách đổi ý");
    }

    [Theory]
    [InlineData("[SALE_NOTES:Giao buổi sáng:SALE_NOTES]")]
    [InlineData("Khách hàng: A\nGhi chú từ Sale: Giao buổi sáng\n[DELIVERY_INFO:{}:DELIVERY_INFO]")]
    public async Task Handle_ReturnsSaleNotesFromCurrentAndLegacyFormats(string workflowData)
    {
        var order = OrderWithItems();
        order.WorkflowData = workflowData;
        ArrangeCommon(order);
        var result = await _handler.Handle(new(1), default);
        result.Data!.SaleNotes.Should().Be("Giao buổi sáng");
    }

    [Theory]
    [InlineData("restock_pending")]
    [InlineData("restocked")]
    public async Task Handle_WhenCancelledAfterPicking_PreservesPickingResult(string returnStatus)
    {
        var order = OrderWithItems(
            new OutboundOrderItem
            {
                OutboundOrderItemId = 10,
                InstrumentId = 101,
                Instrument = Instrument(101, "INV-101", "New"),
                Status = returnStatus
            },
            new OutboundOrderItem
            {
                OutboundOrderItemId = 11,
                InstrumentId = 102,
                Instrument = Instrument(102, "INV-102", "New"),
                Status = null
            });
        order.Status = "Cancelled";
        ArrangeCommon(order);

        var result = await _handler.Handle(new(1), default);

        result.Data!.Items.Should().ContainSingle(item => item.InstrumentId == 101 && item.Status == "pass"
            && item.RestockPending == (returnStatus == "restock_pending")
            && item.Restocked == (returnStatus == "restocked"));
        result.Data.Items.Should().ContainSingle(item => item.InstrumentId == 102 && item.Status == null);
    }

    [Fact]
    public async Task Handle_WhenReplacementHistoryExists_SeparatesActiveAndHistoricalItems()
    {
        var current = new OutboundOrderItem
        {
            OutboundOrderItemId = 10,
            InstrumentId = 101,
            Instrument = Instrument(101, "INV-101", "New")
        };
        var historical = new OutboundOrderItem
        {
            OutboundOrderItemId = 11,
            InstrumentId = 102,
            Instrument = Instrument(102, "INV-102", "New"),
            ReplacedByItemId = 10,
            Status = "lost"
        };
        var order = OrderWithItems(current, historical);
        ArrangeCommon(order);

        var result = await _handler.Handle(new(1), default);

        result.Data!.ItemCount.Should().Be(1);
        result.Data.Items.Should().ContainSingle(x => x.OutboundOrderItemId == 10);
        result.Data.AllItems.Should().HaveCount(2);
        result.Data.Items.Single().ReplacementHistory.Should().ContainSingle(x => x.OutboundOrderItemId == 11);
    }

    [Fact]
    public async Task Handle_WhenCompletedRepairIsLinked_ClearsUnconfirmedLegacyPass()
    {
        var item = new OutboundOrderItem
        {
            OutboundOrderItemId = 10,
            InstrumentId = 101,
            RepairOrderId = 50,
            Instrument = Instrument(101, "INV-101", "Repaired"),
            Status = "pass",
            WasIssued = false
        };
        var order = OrderWithItems(item);
        ArrangeCommon(order, [new RepairOrder
        {
            RepairOrderId = 50,
            InstrumentId = 101,
            TechnicianId = 7,
            Technician = new User { UserId = 7, Username = "tech", FullName = "KTV A", Role = new Role { RoleCode = "REPAIR_TECHNICIAN" } },
            Status = "COMPLETED",
            Instrument = item.Instrument
        }]);

        var result = await _handler.Handle(new(1), default);

        var dto = result.Data!.Items.Single();
        dto.Status.Should().BeNull("repair completion makes the piano ready, but only warehouse picking can mark pass");
        dto.RepairStatus.Should().Be("COMPLETED");
        dto.RepairTechnicianName.Should().Be("KTV A");
    }

    private void ArrangeCommon(OutboundOrder order, IReadOnlyList<RepairOrder>? repairs = null)
    {
        _orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        _repairs.Setup(x => x.GetByInstrumentIdsAsync(It.IsAny<IEnumerable<long>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(repairs ?? []);
        _handovers.Setup(x => x.GetByOutboundOrderIdAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync((OrderHandover?)null);
        _parts.Setup(r => r.GetByRepairOrderIdsAsync(It.IsAny<IReadOnlyCollection<long>>(), default)).ReturnsAsync([]);
    }

    private static OutboundOrder OrderWithItems(params OutboundOrderItem[] items) => new()
    {
        OutboundOrderId = 1,
        OrderCode = "PXK-001",
        Status = "Picking",
        SalesChannel = "Retail",
        Items = items.ToList()
    };

    private static Instrument Instrument(long id, string inventoryNumber, string condition) => new()
    {
        InstrumentId = id,
        InventoryNumber = inventoryNumber,
        Condition = condition,
        Status = "Reserved"
    };
}
