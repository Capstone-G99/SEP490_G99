using PianoBeauty.Application.Features.Inventory.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

public class OrderHandoverStatusResolverTests
{
    [Theory]
    [InlineData("Assigned", "WAITING_PICKING")]
    [InlineData("Picking", "WAITING_PICKING")]
    [InlineData("Inspected", "INSPECTED")]
    [InlineData("PendingDispatch", "PENDING_DISPATCH")]
    [InlineData("Dispatched", "DISPATCHED")]
    public void ReflectsOutboundWarehouseProgress(string outboundStatus, string expected)
    {
        var handover = new OrderHandover
        {
            Status = "WAITING_PICKING",
            HandoverCode = "BG-1",
            CustomerName = "Customer",
            OutboundOrder = new OutboundOrder { Status = outboundStatus, OrderCode = "PXK-BG-1" }
        };

        OrderHandoverStatusResolver.ResolveEffectiveStatus(handover).Should().Be(expected);
    }
}
