using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Repairs.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Repairs;

public class RepairSourceGroupingTests
{
    [Theory]
    [InlineData("APPROVED")]
    [InlineData("COMPLETED")]
    [InlineData("CANCELLED")]
    public async Task RemovedRepairStaysWithRecordedOldOrderInsteadOfCurrentSaleOrder(string status)
    {
        var now = DateTime.UtcNow;
        var repair = new RepairOrder { RepairOrderId = 111, InstrumentId = 411, Status = status, CreatedAt = now,
            Notes = "Tiếp tục kiểm định độc lập sau khi Sale xóa đàn khỏi đơn bàn giao BG-OLD." };
        var old = new OrderHandover { HandoverCode = "BG-OLD", OutboundOrderId = 10,
            CreatedAt = now.AddMinutes(-30), UpdatedAt = now, Status = "CANCELLED" };
        var current = new OrderHandover { HandoverCode = "BG-CURRENT", OutboundOrderId = 20,
            CreatedAt = now, UpdatedAt = now, Items = [new() { InstrumentId = 411 }] };
        var repairs = new Mock<IRepairOrderRepository>();
        repairs.Setup(x => x.GetAllAsync(null, null, null, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<RepairOrder> { repair });
        var outbounds = new Mock<IOutboundOrderRepository>();
        outbounds.Setup(x => x.GetAllAsync(It.IsAny<CancellationToken>())).ReturnsAsync(new List<OutboundOrder>());
        var handovers = new Mock<IOrderHandoverRepository>();
        handovers.Setup(x => x.GetAllAsync(null, null, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<OrderHandover> { current, old });

        var details = new Mock<IRepairDetailRepository>();
        details.Setup(x => x.GetLatestTypesAsync(It.IsAny<IReadOnlyList<long>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((IReadOnlyList<long> ids, CancellationToken _) =>
                ids.Contains(111) ? new Dictionary<long, string?> { [111] = "REPAIRABLE" } : []);

        var result = await new GetAllRepairOrdersQueryHandler(repairs.Object, outbounds.Object, handovers.Object, details.Object)
            .Handle(new(), default);

        result.Data.Should().ContainSingle().Which.SourceHandoverCode.Should().Be("BG-OLD");
        result.Data!.Single().SourceOutboundOrderId.Should().Be(10);
        result.Data!.Single().LatestRepairType.Should().Be(status == "APPROVED" ? "REPAIRABLE" : null);
    }
}
