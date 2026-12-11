using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Repairs.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Repairs;

public sealed class GetAllRepairOrdersQueryHandlerTests
{
    private readonly Mock<IRepairOrderRepository> _repairs = new();
    private readonly Mock<IOutboundOrderRepository> _outbounds = new();
    private readonly Mock<IRepairDetailRepository> _details = new();

    [Fact]
    public async Task Handle_WhenRepositoryIsEmpty_ReturnsEmptyList()
    {
        Arrange([], [], []);
        var handler = new GetAllRepairOrdersQueryHandler(_repairs.Object, _outbounds.Object, _details.Object);

        var result = await handler.Handle(new(), default);

        result.IsSuccess.Should().BeTrue();
        result.Data.Should().BeEmpty();
        _repairs.Verify(x => x.GetAllAsync(null, null, null, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_WhenStatusHasWhitespace_NormalizesStatusBeforeQuerying()
    {
        Arrange([], [], []);
        var handler = new GetAllRepairOrdersQueryHandler(_repairs.Object, _outbounds.Object, _details.Object);

        await handler.Handle(new(Status: " pending_review "), default);

        _repairs.Verify(x => x.GetAllAsync(null, null, "PENDING_REVIEW", It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_WhenRepairIsLinkedToOutbound_ReturnsSourceInformation()
    {
        var repair = RepairTestData.Order();
        var outbound = new OutboundOrder
        {
            OutboundOrderId = 20,
            OrderCode = "PXK-20",
            Items = [new OutboundOrderItem { InstrumentId = repair.InstrumentId, RepairOrderId = repair.RepairOrderId }]
        };
        var handover = new OrderHandover
        {
            OrderHandoverId = 30,
            HandoverCode = "BG-30",
            OutboundOrderId = 20,
            OutboundOrder = outbound,
            CustomerName = "Customer"
        };
        Arrange([repair], [outbound], [handover]);
        var handler = new GetAllRepairOrdersQueryHandler(_repairs.Object, _outbounds.Object, _details.Object);

        var result = await handler.Handle(new(), default);

        result.Data.Should().ContainSingle();
        result.Data!.Single().SourceOutboundOrderId.Should().Be(20);
        result.Data!.Single().SourceOutboundOrderCode.Should().Be("PXK-20");
        result.Data!.Single().SourceHandoverCode.Should().BeNull();
    }

    [Fact]
    public async Task Handle_WhenRepairIsAfterSalesReturn_DoesNotGroupWithOriginalOutbound()
    {
        var repair = RepairTestData.Order();
        repair.Notes = "[AFTER_SALES_RETURN:1]";
        var outbound = new OutboundOrder
        {
            OutboundOrderId = 20,
            OrderCode = "PXK-20",
            Items = [new OutboundOrderItem { InstrumentId = repair.InstrumentId, RepairOrderId = repair.RepairOrderId }]
        };
        Arrange([repair], [outbound], []);
        var handler = new GetAllRepairOrdersQueryHandler(_repairs.Object, _outbounds.Object, _details.Object);

        var result = await handler.Handle(new(), default);

        result.Data!.Single().SourceOutboundOrderId.Should().BeNull();
        result.Data!.Single().SourceHandoverCode.Should().BeNull();
    }

    private void Arrange(IReadOnlyList<RepairOrder> repairs, IReadOnlyList<OutboundOrder> outbounds,
        IReadOnlyList<OrderHandover> handovers)
    {
        _repairs.Setup(x => x.GetAllAsync(It.IsAny<long?>(), It.IsAny<long?>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(repairs);
        _outbounds.Setup(x => x.GetByRepairOrderIdsAsync(It.IsAny<IReadOnlyList<long>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(outbounds);
        _details.Setup(x => x.GetLatestTypesAsync(It.IsAny<IReadOnlyList<long>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new Dictionary<long, string?>());
    }
}
