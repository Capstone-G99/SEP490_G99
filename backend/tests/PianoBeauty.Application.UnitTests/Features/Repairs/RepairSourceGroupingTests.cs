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
    public async Task RemovedRepairWithoutLinkedOutboundRemainsUngrouped(string status)
    {
        var now = DateTime.UtcNow;
        var repair = new RepairOrder
        {
            RepairOrderId = 111,
            InstrumentId = 411,
            Status = status,
            CreatedAt = now,
            Notes = "Tiếp tục kiểm định độc lập sau khi Sale xóa đàn khỏi đơn bàn giao BG-OLD."
        };
        var repairs = new Mock<IRepairOrderRepository>();
        repairs.Setup(x => x.GetAllAsync(null, null, null, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<RepairOrder> { repair });
        var outbounds = new Mock<IOutboundOrderRepository>();
        outbounds.Setup(x => x.GetByRepairOrderIdsAsync(It.IsAny<IReadOnlyCollection<long>>(), It.IsAny<CancellationToken>())).ReturnsAsync(new List<OutboundOrder>());
        var details = new Mock<IRepairDetailRepository>();
        details.Setup(x => x.GetLatestTypesAsync(It.IsAny<IReadOnlyList<long>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((IReadOnlyList<long> ids, CancellationToken _) =>
                ids.Contains(111) ? new Dictionary<long, string?> { [111] = "REPAIRABLE" } : []);

        var result = await new GetAllRepairOrdersQueryHandler(repairs.Object, outbounds.Object, details.Object)
            .Handle(new(), default);

        result.Data.Should().ContainSingle().Which.SourceHandoverCode.Should().BeNull();
        result.Data!.Single().SourceOutboundOrderId.Should().BeNull();
        result.Data!.Single().LatestRepairType.Should().Be(status == "APPROVED" ? "REPAIRABLE" : null);
    }
}
