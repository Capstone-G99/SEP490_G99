using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

public sealed class FinalizeOrderHandoverCommandHandlerTests
{
    private readonly Mock<IUnitOfWork> _uow = new();
    private readonly Mock<IOrderHandoverRepository> _handovers = new();
    private readonly Mock<IOutboundOrderRepository> _outbounds = new();
    private readonly Mock<IRepairOrderRepository> _repairs = new();
    private readonly Mock<ICurrentUserService> _actor = new();
    private readonly Mock<IMediator> _mediator = new();

    public FinalizeOrderHandoverCommandHandlerTests()
    {
        _uow.SetupGet(x => x.OrderHandovers).Returns(_handovers.Object);
        _uow.SetupGet(x => x.OutboundOrders).Returns(_outbounds.Object);
        _uow.SetupGet(x => x.RepairOrders).Returns(_repairs.Object);
    }

    [Fact]
    public async Task Handle_WhenUserIsNotAuthenticated_ReturnsUnauthorized()
    {
        _actor.SetupGet(x => x.UserId).Returns((long?)null);

        var result = await Handler().Handle(new(1), default);

        result.StatusCode.Should().Be(401);
        _handovers.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task Handle_WhenHandoverDoesNotExist_ReturnsNotFound()
    {
        _actor.SetupGet(x => x.UserId).Returns(2);
        _handovers.Setup(x => x.GetByIdAsync(999, It.IsAny<CancellationToken>())).ReturnsAsync((OrderHandover?)null);

        var result = await Handler().Handle(new(999), default);

        result.StatusCode.Should().Be(404);
    }

    [Fact]
    public async Task Handle_WhenAnotherSalesStaffCreatedOrder_ReturnsForbidden()
    {
        _actor.SetupGet(x => x.UserId).Returns(2);
        _handovers.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new OrderHandover { OrderHandoverId = 1, SaleStaffId = 3, CustomerName = "Customer" });

        var result = await Handler().Handle(new(1), default);

        result.StatusCode.Should().Be(403);
    }

    [Fact]
    public async Task Handle_WhenOutboundIsAlreadyFinalized_ReturnsSuccessWithoutMediatorCall()
    {
        ArrangeLinked("PendingDispatch", "pass");

        var result = await Handler().Handle(new(1), default);

        result.IsSuccess.Should().BeTrue();
        _mediator.Verify(x => x.Send(It.IsAny<UpdateOutboundOrderCommand>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_WhenPickingResultsAreIncomplete_ReturnsConflict()
    {
        ArrangeLinked("Picking", null);
        _repairs.Setup(x => x.GetByInstrumentIdsAsync(It.IsAny<IEnumerable<long>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([]);

        var result = await Handler().Handle(new(1), default);

        result.StatusCode.Should().Be(409);
        result.Error.Should().Contain("kết quả kiểm hàng cuối cùng");
    }

    [Fact]
    public async Task Handle_WhenAllResultsAreValid_FinalizesOutboundOrder()
    {
        ArrangeLinked("Inspected", "pass");
        _repairs.Setup(x => x.GetByInstrumentIdsAsync(It.IsAny<IEnumerable<long>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([]);
        _mediator.Setup(x => x.Send(It.Is<UpdateOutboundOrderCommand>(c => c.Dto.Status == "Completed"),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(Result<OutboundOrderSummaryDto>.Success(new()));

        var result = await Handler().Handle(new(1), default);

        result.IsSuccess.Should().BeTrue();
        _mediator.Verify(x => x.Send(It.Is<UpdateOutboundOrderCommand>(c => c.Dto.Status == "Completed"),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    private void ArrangeLinked(string outboundStatus, string? itemStatus)
    {
        _actor.SetupGet(x => x.UserId).Returns(2);
        var outbound = new OutboundOrder
        {
            OutboundOrderId = 10,
            OrderCode = "PXK-10",
            Status = outboundStatus,
            DispatchOrder = outboundStatus == "PendingDispatch" ? new DispatchOrder { Status = "PendingDispatch" } : null,
            Items = [new OutboundOrderItem
            {
                OutboundOrderItemId = 100, InstrumentId = 20, Status = itemStatus,
                Instrument = new Instrument { InstrumentId = 20, Condition = "New" }
            }]
        };
        _handovers.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(new OrderHandover
        {
            OrderHandoverId = 1,
            SaleStaffId = 2,
            CustomerName = "Customer",
            OutboundOrderId = 10,
            Items = []
        });
        _outbounds.Setup(x => x.GetByIdAsync(10, It.IsAny<CancellationToken>())).ReturnsAsync(outbound);
    }

    private FinalizeOrderHandoverCommandHandler Handler() => new(_uow.Object, _actor.Object, _mediator.Object);
}
