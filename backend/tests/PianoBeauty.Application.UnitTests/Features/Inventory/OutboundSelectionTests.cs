using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

public class OutboundSelectionTests
{
    [Fact]
    public async Task MissingInstrumentAfterSelectionBlocksCreationAndExplainsTheAudit()
    {
        var selections = new Mock<IOutboundSelectionRepository>();
        var actor = new Mock<ICurrentUserService>();
        actor.SetupGet(user => user.UserId).Returns(7);
        var sender = new Mock<ISender>(MockBehavior.Strict);
        var session = Guid.NewGuid();
        var dto = new CreateOutboundOrderDto { Items = [new() { InstrumentId = 42 }] };
        const string message = "DIAPASON 132SW (serial 90892) không được tìm thấy khi kiểm kê.";
        selections.Setup(repo => repo.GetAuditConflictAsync(new long[] { 42 }, default)).ReturnsAsync(message);
        selections.Setup(repo => repo.ValidateAsync(session, 7, new long[] { 42 }, default)).ReturnsAsync(true);

        var handler = new CreateSelectedOrderHandler(selections.Object, actor.Object, sender.Object);
        var result = await handler.Handle(new CreateSelectedOutboundOrderCommand(dto, session), default);

        result.StatusCode.Should().Be(409);
        result.Error.Should().Be(message);
        sender.VerifyNoOtherCalls();
    }

    [Theory]
    [InlineData(false, false, 409)]
    [InlineData(true, false, 400)]
    [InlineData(true, true, 201)]
    public async Task SelectionIsConsumedOnlyAfterSuccessfulCreation(bool valid, bool created, int status)
    {
        var selections = new Mock<IOutboundSelectionRepository>();
        var actor = new Mock<ICurrentUserService>();
        actor.SetupGet(a => a.UserId).Returns(7);
        var sender = new Mock<ISender>();
        var session = Guid.NewGuid();
        var dto = new CreateOutboundOrderDto
        {
            Items = [new() { InstrumentId = 42 }, new() { AccessoryId = 5 }]
        };
        var ct = CancellationToken.None;
        selections.Setup(s => s.ValidateAsync(session, 7, new long[] { 42 }, ct)).ReturnsAsync(valid);
        sender.Setup(s => s.Send(new CreateOutboundOrderCommand(dto), ct)).ReturnsAsync(created
            ? Result<OutboundOrderSummaryDto>.Success(new(), 201)
            : Result<OutboundOrderSummaryDto>.Failure("Invalid order", 400));

        var handler = new CreateSelectedOrderHandler(selections.Object, actor.Object, sender.Object);
        var result = await handler.Handle(new CreateSelectedOutboundOrderCommand(dto, session), ct);

        result.StatusCode.Should().Be(status);
        sender.Verify(s => s.Send(new CreateOutboundOrderCommand(dto), ct), valid ? Times.Once() : Times.Never());
        selections.Verify(s => s.ConsumeAsync(session, 7, new long[] { 42 }, ct),
            created ? Times.Once() : Times.Never());
    }
}
