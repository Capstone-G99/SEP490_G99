using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

public sealed class OutboundInspectionQueryTests
{
    [Theory]
    [InlineData(null, false, "Picking", null)]
    [InlineData("", false, "Picking", null)]
    [InlineData("repair_pending_qa", false, "Picking", null)]
    [InlineData("pass", false, "Picking", null)]
    [InlineData("pass", true, "Picking", "pass")]
    [InlineData("pass", false, "Inspected", "pass")]
    [InlineData("missing", false, "Picking", "missing")]
    public async Task CompletedRepairKeepsWarehouseInspectionIndependent(
        string? storedStatus,
            bool confirmedPicking,
            string orderStatus,
            string? expectedStatus)
    {
        var orders = new Mock<IOutboundOrderRepository>();
        var repairs = new Mock<IRepairOrderRepository>();
        var order = new OutboundOrder
        {
            OutboundOrderId = 1,
            OrderCode = "OUT-1",
            Status = orderStatus,
            Items = [new OutboundOrderItem
            {
                OutboundOrderItemId = 1, InstrumentId = 10, RepairOrderId = 20,
                Status = storedStatus,
                InventoryTransactionId = confirmedPicking ? 30 : null,
                Instrument = new Instrument { InstrumentId = 10, Condition = "Repaired" }
            }]
        };
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        repairs.Setup(x => x.GetByInstrumentIdsAsync(It.IsAny<IEnumerable<long>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<RepairOrder>
            {
                new() { RepairOrderId = 20, InstrumentId = 10, Status = "COMPLETED" }
            });

        var result = await new GetOutboundOrderByIdQueryHandler(orders.Object, repairs.Object)
            .Handle(new(1), default);

        result.IsSuccess.Should().BeTrue();
        result.Data!.Items.Single().Status.Should().Be(expectedStatus);
        result.Data.Items.Single().RepairStatus.Should().Be("COMPLETED");
        order.Items.Single().Status.Should().Be(storedStatus);
    }
}
