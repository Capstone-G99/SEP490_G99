using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

public class OutboundReplacementRulesTests
{
    [Theory]
    [InlineData("New", "New", "Available", true)]
    [InlineData("New", "Repaired", "Available", false)]
    [InlineData("New", "Unrepairable", "PendingDisposal", false)]
    [InlineData("Repaired", "New", "Available", false)]
    [InlineData("Repaired", "Repaired", "Available", true)]
    [InlineData("Repaired", "Unrepairable", "PendingDisposal", false)]
    [InlineData("Unrepairable", "New", "Available", false)]
    [InlineData("Unrepairable", "Repaired", "Available", false)]
    [InlineData("Unrepairable", "Unrepairable", "PendingDisposal", true)]
    [InlineData("Repaired", "Used", "Repaired", true)]
    [InlineData("Repaired", "Used", "Available", false)]
    [InlineData("Used", "Repaired", "Available", true)]
    [InlineData("Used", "Used", "Repaired", true)]
    [InlineData("Used", "New", "Available", false)]
    [InlineData("Đã sửa chữa", "Repaired", "Repaired", true)]
    [InlineData("Không thể sửa chữa", "Unrepairable", "Chờ thanh lý", true)]
    [InlineData("New", "New", "Reserved", false)]
    [InlineData("Repaired", "Repaired", "Out-for-repair", true)]
    public async Task ReplacementEligibilityDependsOnConditionGroupAndStatus(
        string originalCondition,
            string replacementCondition,
            string replacementStatus,
            bool allowed)
    {
        var uow = new Mock<IUnitOfWork>();
        var orders = new Mock<IOutboundOrderRepository>();
        var instruments = new Mock<IInstrumentRepository>();
        var movements = new Mock<IInventoryTransactionRepository>();
        uow.Setup(x => x.OutboundOrders).Returns(orders.Object);
        uow.Setup(x => x.Instruments).Returns(instruments.Object);
        uow.Setup(x => x.InventoryTransactions).Returns(movements.Object);
        uow.Setup(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()))
            .Returns((Func<CancellationToken, Task> operation, CancellationToken ct) => operation(ct));
        movements.Setup(x => x.AddAsync(It.IsAny<InventoryTransaction>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((InventoryTransaction movement, CancellationToken _) => { movement.InventoryTransactionId = 1; return movement; });
        var original = new Instrument { InstrumentId = 1, Condition = originalCondition, Status = "Reserved", LocationId = 1 };
        var replacement = new Instrument { InstrumentId = 2, Condition = replacementCondition, Status = replacementStatus, LocationId = 2 };
        var item = new OutboundOrderItem { OutboundOrderItemId = 1, InstrumentId = 1, Instrument = original, FromLocationId = 1, Status = "missing" };
        var order = new OutboundOrder { OutboundOrderId = 1, OrderCode = "OUT", Status = "Inspected", Items = [item] };
        orders.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(order);
        instruments.Setup(x => x.GetByIdAsync(2)).ReturnsAsync(replacement);
        instruments.Setup(x => x.GetAllAsync()).ReturnsAsync([replacement]);
        uow.Setup(x => x.SaveChangesAsync(It.IsAny<CancellationToken>())).ReturnsAsync(() =>
        {
            foreach (var added in order.Items.Where(i => i.OutboundOrderItemId == 0))
                added.OutboundOrderItemId = 20;
            return 1;
        });

        var result = await new SwapOutboundOrderItemCommandHandler(uow.Object).Handle(new(1,
            new SwapOutboundOrderItemDto { TargetItemId = 1, ReplacementInstrumentId = 2 }), default);

        result.IsSuccess.Should().Be(allowed);
        if (allowed)
        {
            replacement.Status.Should().Be("Reserved");
            original.Status.Should().Be("Lost");
            order.Status.Should().Be("Assigned");
            item.ReplacedByItemId.Should().Be(20);
            order.Items.Last().Status.Should().BeNull();
        }
        else
        {
            result.StatusCode.Should().Be(409);
            original.Status.Should().Be("Reserved");
            replacement.Status.Should().Be(replacementStatus);
            order.Items.Should().ContainSingle();
            uow.Verify(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
        }
    }
}
