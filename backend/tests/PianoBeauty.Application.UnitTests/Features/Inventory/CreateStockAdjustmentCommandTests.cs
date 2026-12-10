using FluentAssertions;
using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

/// <summary>
/// Unit tests for <see cref="CreateStockAdjustmentCommandHandler"/> — covers
/// UC-62 / UC-63 / UC-64 rules:
///   - Caller must be authenticated (401) and the instrument must exist (404)
///   - Terminal instrument statuses cannot be adjusted (409)
///   - AdjustmentType must be Damaged or Lost (400); quantity must be 1 (400)
///   - Reason is mandatory (400)
///   - A second pending adjustment for the same instrument is rejected (409)
///   - On success: a Pending header with a server-side ADJ- code is created and
///     no InventoryTransaction is appended (approval is the only stock-affecting step)
/// </summary>
public sealed class CreateStockAdjustmentCommandTests
{
    private const long UserId = 42;
    private const long InstrumentId = 100;

    private readonly Mock<IUnitOfWork> _uow = new(MockBehavior.Loose);
    private readonly Mock<IInstrumentRepository> _instruments = new(MockBehavior.Loose);
    private readonly Mock<IStockAdjustmentRepository> _adjustments = new(MockBehavior.Loose);
    private readonly Mock<IInventoryTransactionRepository> _transactions = new(MockBehavior.Loose);
    private readonly Mock<ICurrentUserService> _currentUser = new(MockBehavior.Loose);
    private CreateStockAdjustmentCommandHandler Sut => new(_uow.Object, _currentUser.Object);

    private long _nextAdjustmentId = 300;

    public CreateStockAdjustmentCommandTests()
    {
        _uow.Setup(u => u.Instruments).Returns(_instruments.Object);
        _uow.Setup(u => u.StockAdjustments).Returns(_adjustments.Object);
        _uow.Setup(u => u.InventoryTransactions).Returns(_transactions.Object);
        _currentUser.Setup(c => c.IsAuthenticated).Returns(true);
        _currentUser.Setup(c => c.UserId).Returns(UserId);

        _adjustments
            .Setup(a => a.AddAsync(It.IsAny<StockAdjustment>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((StockAdjustment adj, CancellationToken _) =>
            {
                adj.StockAdjustmentId = _nextAdjustmentId++;
                return adj;
            });
        _adjustments
            .Setup(a => a.CountForDateAsync(It.IsAny<DateOnly>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(2);
    }

    private static Instrument BuildInstrument(string status = "Available") => new()
    {
        InstrumentId = InstrumentId,
        InventoryNumber = "INS-20260307-0001",
        InstrumentTypeId = 2,
        ModelId = 3,
        Condition = "Used",
        Status = status,
        LocationId = 10
    };

    [Fact]
    public async Task Handle_CreatesPendingAdjustment_WithServerSideCode()
    {
        _instruments.Setup(i => i.GetByIdAsync(InstrumentId)).ReturnsAsync(BuildInstrument());
        _adjustments.Setup(a => a.HasPendingAsync(InstrumentId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);
                var result = await Sut.Handle(new CreateStockAdjustmentCommand(new CreateStockAdjustmentDto
        {
            InstrumentId = InstrumentId,
            AdjustmentType = "Damaged",
            Quantity = 1,
            Reason = "Water damage on the left pedal"
        }));

        result.IsSuccess.Should().BeTrue();
        result.StatusCode.Should().Be(201);
        result.Data!.Status.Should().Be("Pending");
        result.Data.AdjustmentType.Should().Be("Damaged");
        result.Data.Quantity.Should().Be(1);
        result.Data.Reason.Should().Be("Water damage on the left pedal");
        result.Data.ReferenceTransactionId.Should().BeNull();
        result.Data.AdjustmentCode.Should().MatchRegex(@"^ADJ-[0-9A-Z]{10}$");

        // Creating the header must not touch the append-only transaction log.
        _transactions.Verify(t => t.AddAsync(
            It.IsAny<InventoryTransaction>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_Unauthenticated_Returns401()
    {
        _currentUser.Setup(c => c.IsAuthenticated).Returns(false);
                var result = await Sut.Handle(new CreateStockAdjustmentCommand(new CreateStockAdjustmentDto
        {
            InstrumentId = InstrumentId,
            AdjustmentType = "Lost",
            Reason = "Missing during count"
        }));

        result.StatusCode.Should().Be(401);
    }

    [Fact]
    public async Task Handle_UnknownInstrument_Returns404()
    {
        _instruments.Setup(i => i.GetByIdAsync(InstrumentId)).ReturnsAsync((Instrument?)null);
                var result = await Sut.Handle(new CreateStockAdjustmentCommand(new CreateStockAdjustmentDto
        {
            InstrumentId = InstrumentId,
            AdjustmentType = "Lost",
            Reason = "Missing during count"
        }));

        result.StatusCode.Should().Be(404);
    }

    [Theory]
    [InlineData("Sold")]
    [InlineData("Scrapped")]
    [InlineData("Dispatching")]
    public async Task Handle_TerminalInstrumentStatus_Returns409(string status)
    {
        _instruments.Setup(i => i.GetByIdAsync(InstrumentId)).ReturnsAsync(BuildInstrument(status));
                var result = await Sut.Handle(new CreateStockAdjustmentCommand(new CreateStockAdjustmentDto
        {
            InstrumentId = InstrumentId,
            AdjustmentType = "Lost",
            Reason = "Missing during count"
        }));

        result.StatusCode.Should().Be(409);
    }

    [Theory]
    [InlineData("DamagedExtra")]
    [InlineData("")]
    [InlineData("damaged")]
    public async Task Handle_InvalidAdjustmentType_Returns400(string adjustmentType)
    {
        _instruments.Setup(i => i.GetByIdAsync(InstrumentId)).ReturnsAsync(BuildInstrument());
                var result = await Sut.Handle(new CreateStockAdjustmentCommand(new CreateStockAdjustmentDto
        {
            InstrumentId = InstrumentId,
            AdjustmentType = adjustmentType,
            Reason = "Some reason"
        }));

        result.StatusCode.Should().Be(400);
    }

    [Fact]
    public async Task Handle_QuantityOtherThanOne_Returns400()
    {
        _instruments.Setup(i => i.GetByIdAsync(InstrumentId)).ReturnsAsync(BuildInstrument());
                var result = await Sut.Handle(new CreateStockAdjustmentCommand(new CreateStockAdjustmentDto
        {
            InstrumentId = InstrumentId,
            AdjustmentType = "Lost",
            Quantity = 3,
            Reason = "Some reason"
        }));

        result.StatusCode.Should().Be(400);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Handle_BlankReason_Returns400(string reason)
    {
        _instruments.Setup(i => i.GetByIdAsync(InstrumentId)).ReturnsAsync(BuildInstrument());
                var result = await Sut.Handle(new CreateStockAdjustmentCommand(new CreateStockAdjustmentDto
        {
            InstrumentId = InstrumentId,
            AdjustmentType = "Lost",
            Reason = reason
        }));

        result.StatusCode.Should().Be(400);
    }

    [Fact]
    public async Task Handle_ExistingPendingAdjustment_Returns409()
    {
        _instruments.Setup(i => i.GetByIdAsync(InstrumentId)).ReturnsAsync(BuildInstrument());
        _adjustments.Setup(a => a.HasPendingAsync(InstrumentId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);
                var result = await Sut.Handle(new CreateStockAdjustmentCommand(new CreateStockAdjustmentDto
        {
            InstrumentId = InstrumentId,
            AdjustmentType = "Lost",
            Reason = "Missing during count"
        }));

        result.StatusCode.Should().Be(409);
        _adjustments.Verify(a => a.AddAsync(
            It.IsAny<StockAdjustment>(), It.IsAny<CancellationToken>()), Times.Never);
    }
}
