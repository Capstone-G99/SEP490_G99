using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

public sealed class OutboundTransactionCoverageTests
{
    [Theory]
    [InlineData(false, "Available", true, false, 401)]
    [InlineData(true, null, true, false, 404)]
    [InlineData(true, "Sold", true, false, 409)]
    [InlineData(true, "available", true, false, 409)]
    [InlineData(true, "Available", false, false, 409)]
    [InlineData(true, "Available", true, true, 409)]
    public async Task Reject_DoesNotChangeInventory(bool authenticated, string? status, bool location, bool duplicate, int expected)
    {
        var uow = new Mock<IUnitOfWork> { DefaultValue = DefaultValue.Mock };
        var user = new Mock<ICurrentUserService>();
        user.SetupGet(x => x.IsAuthenticated).Returns(authenticated);
        user.SetupGet(x => x.UserId).Returns(12L);
        var instrument = new Instrument { InstrumentId = 1, Status = status ?? "Available", LocationId = location ? 5 : null };
        uow.Setup(x => x.Instruments.GetByIdAsync(1)).ReturnsAsync(status == null ? null : instrument);
        uow.Setup(x => x.OutboundOrders.CodeExistsAsync("PX1", null, default)).ReturnsAsync(duplicate);
        var result = await new CreateOutboundTransactionCommandHandler(uow.Object, user.Object)
            .Handle(new(new() { InstrumentIds = [1], ReferenceDocument = "PX1" }), default);
        result.StatusCode.Should().Be(expected);
        instrument.Status.Should().Be(status ?? "Available");
        uow.Verify(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), default), Times.Never);
    }

    [Theory]
    [InlineData(0, "PX1")]
    [InlineData(2, "PX1")]
    [InlineData(1, " ")]
    public async Task Reject_EmptyDuplicateIdsOrBlankDocument(int count, string reference)
    {
        var uow = new Mock<IUnitOfWork>(MockBehavior.Strict);
        var user = new Mock<ICurrentUserService>();
        user.SetupGet(x => x.IsAuthenticated).Returns(true);
        user.SetupGet(x => x.UserId).Returns(12L);
        var result = await new CreateOutboundTransactionCommandHandler(uow.Object, user.Object)
            .Handle(new(new() { InstrumentIds = Enumerable.Repeat(1L, count).ToList(), ReferenceDocument = reference }), default);
        result.StatusCode.Should().Be(400);
        uow.VerifyNoOtherCalls();
    }

    [Theory]
    [InlineData(1)]
    [InlineData(2)]
    public async Task Issue_AppendsMovementPerInstrumentAndClearsLocation(int count)
    {
        var uow = new Mock<IUnitOfWork> { DefaultValue = DefaultValue.Mock };
        var user = new Mock<ICurrentUserService>();
        user.SetupGet(x => x.IsAuthenticated).Returns(true);
        user.SetupGet(x => x.UserId).Returns(12L);
        var instruments = Enumerable.Range(1, count).Select(i => new Instrument { InstrumentId = i, Status = "Available", LocationId = 5 }).ToList();
        foreach (var instrument in instruments)
            uow.Setup(x => x.Instruments.GetByIdAsync(instrument.InstrumentId)).ReturnsAsync(instrument);
        uow.Setup(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), default))
            .Returns((Func<CancellationToken, Task> operation, CancellationToken ct) => operation(ct));
        uow.Setup(x => x.InventoryTransactions.AddAsync(It.IsAny<InventoryTransaction>(), default))
            .ReturnsAsync((InventoryTransaction transaction, CancellationToken _) => transaction);
        var result = await new CreateOutboundTransactionCommandHandler(uow.Object, user.Object)
            .Handle(new(new() { InstrumentIds = instruments.Select(i => i.InstrumentId).ToList(), ReferenceDocument = " PX1 " }), default);
        result.StatusCode.Should().Be(201);
        result.Data!.ReferenceDocument.Should().Be("PX1");
        result.Data.Items.Should().HaveCount(count);
        instruments.Should().OnlyContain(i => i.Status == "Sold" && i.LocationId == null);
        uow.Verify(x => x.InventoryTransactions.AddAsync(It.Is<InventoryTransaction>(t =>
            t.FromLocationId == 5 && t.ToLocationId == null && t.TransactionType == "Outbound"
            && t.ReferenceType == "PX1" && t.PerformedBy == 12), default), Times.Exactly(count));
        uow.Verify(x => x.SaveChangesAsync(default), Times.Once);
    }
}
