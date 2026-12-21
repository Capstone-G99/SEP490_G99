using FluentAssertions;
using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

/// <summary>
/// Unit tests for <see cref="ApproveStockAdjustmentCommandHandler"/> and
/// <see cref="RejectStockAdjustmentCommandHandler"/> — covers UC-66 / UC-67:
///   - Only a Pending adjustment can be reviewed; terminal states return 409
///   - Approving appends exactly one Adjustment transaction (AGENT.md §4)
///   - Lost moves the instrument to Lost and clears its location
///   - Damaged sets Used/Out-for-repair and records the note
///   - Rejecting changes status only — no transaction, instrument untouched
/// </summary>
public sealed class StockAdjustmentReviewCommandTests
{
    private const long ReviewerId = 42;
    private const long InstrumentId = 100;
    private const long AdjustmentId = 300;

    private readonly Mock<IUnitOfWork> _uow = new(MockBehavior.Loose);
    private readonly Mock<IInstrumentRepository> _instruments = new(MockBehavior.Loose);
    private readonly Mock<IStockAdjustmentRepository> _adjustments = new(MockBehavior.Loose);
    private readonly Mock<IInventoryTransactionRepository> _transactions = new(MockBehavior.Loose);
    private readonly Mock<ICurrentUserService> _currentUser = new(MockBehavior.Loose);

    public StockAdjustmentReviewCommandTests()
    {
        _uow.Setup(u => u.Instruments).Returns(_instruments.Object);
        _uow.Setup(u => u.StockAdjustments).Returns(_adjustments.Object);
        _uow.Setup(u => u.InventoryTransactions).Returns(_transactions.Object);
        _currentUser.Setup(c => c.IsAuthenticated).Returns(true);
        _currentUser.Setup(c => c.UserId).Returns(ReviewerId);

        _transactions
            .Setup(t => t.AddAsync(It.IsAny<InventoryTransaction>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((InventoryTransaction tx, CancellationToken _) =>
            {
                tx.InventoryTransactionId = 777;
                return tx;
            });
        _adjustments
            .Setup(a => a.UpdateAsync(It.IsAny<StockAdjustment>(), It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);
        _instruments
            .Setup(i => i.UpdateAsync(It.IsAny<Instrument>(), It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);
        _uow.Setup(u => u.ExecuteInTransactionAsync(
                It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()))
            .Returns((Func<CancellationToken, Task> operation, CancellationToken _) => operation(CancellationToken.None));
    }

    private static StockAdjustment BuildAdjustment(string type, string status = "Pending") => new()
    {
        StockAdjustmentId = AdjustmentId,
        AdjustmentCode = "ADJ-20260307-0001",
        InstrumentId = InstrumentId,
        AdjustmentType = type,
        Quantity = 1,
        Reason = "Hammer felt torn",
        Status = status,
        CreatedBy = 7,
        CreatedByUser = new User { UserId = 7, Username = "staff" },
        Instrument = new Instrument
        {
            InstrumentId = InstrumentId,
            InventoryNumber = "INS-20260307-0001",
            Status = "Available",
            Notes = null
        }
    };

    private static Instrument BuildInstrument() => new()
    {
        InstrumentId = InstrumentId,
        InventoryNumber = "INS-20260307-0001",
        InstrumentTypeId = 2,
        ModelId = 3,
        Condition = "Used",
        Status = "Available",
        LocationId = 10,
        Notes = null
    };

    [Fact]
    public async Task Approve_Lost_AppendsTransactionAndScrapsInstrument()
    {
        _adjustments.Setup(a => a.GetByIdWithDetailsAsync(AdjustmentId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(BuildAdjustment("Lost"));
        _instruments.Setup(i => i.GetByIdAsync(InstrumentId)).ReturnsAsync(BuildInstrument());
        var sut = new ApproveStockAdjustmentCommandHandler(_uow.Object, _currentUser.Object);

        var result = await sut.Handle(new ApproveStockAdjustmentCommand(AdjustmentId));

        result.IsSuccess.Should().BeTrue();
        result.StatusCode.Should().Be(200);
        result.Data!.Status.Should().Be("Approved");
        result.Data.ReviewedBy.Should().Be(ReviewerId);
        result.Data.ReferenceTransactionId.Should().Be(777);

        _transactions.Verify(t => t.AddAsync(
            It.Is<InventoryTransaction>(x =>
                x.TransactionType == "Adjustment" &&
                x.InstrumentId == InstrumentId &&
                x.ReferenceType == "StockAdjustment" &&
                x.ReferenceId == AdjustmentId),
            It.IsAny<CancellationToken>()), Times.Once);

        _instruments.Verify(i => i.UpdateAsync(
            It.Is<Instrument>(x => x.Status == "Lost" && x.LocationId == null), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Approve_Damaged_MakesInstrumentUsedAndAwaitingRepair()
    {
        _adjustments.Setup(a => a.GetByIdWithDetailsAsync(AdjustmentId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(BuildAdjustment("Damaged"));
        _instruments.Setup(i => i.GetByIdAsync(InstrumentId)).ReturnsAsync(BuildInstrument());
        var sut = new ApproveStockAdjustmentCommandHandler(_uow.Object, _currentUser.Object);

        var result = await sut.Handle(new ApproveStockAdjustmentCommand(AdjustmentId));

        result.IsSuccess.Should().BeTrue();
        result.Data!.Status.Should().Be("Approved");

        _instruments.Verify(i => i.UpdateAsync(
            It.Is<Instrument>(x => x.Status == "Out-for-repair" && x.Condition == "Used" && x.Notes!.Contains("Damaged: Hammer felt torn")),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    [Theory]
    [InlineData("Approved")]
    [InlineData("Rejected")]
    public async Task Approve_AlreadyReviewed_Returns409(string status)
    {
        _adjustments.Setup(a => a.GetByIdWithDetailsAsync(AdjustmentId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(BuildAdjustment("Lost", status));
        var sut = new ApproveStockAdjustmentCommandHandler(_uow.Object, _currentUser.Object);

        var result = await sut.Handle(new ApproveStockAdjustmentCommand(AdjustmentId));

        result.StatusCode.Should().Be(409);
        _transactions.Verify(t => t.AddAsync(
            It.IsAny<InventoryTransaction>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Approve_UnknownAdjustment_Returns404()
    {
        _adjustments.Setup(a => a.GetByIdWithDetailsAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((StockAdjustment?)null);
        var sut = new ApproveStockAdjustmentCommandHandler(_uow.Object, _currentUser.Object);

        var result = await sut.Handle(new ApproveStockAdjustmentCommand(AdjustmentId));

        result.StatusCode.Should().Be(404);
    }

    [Fact]
    public async Task Reject_ChangesStatusOnly_NoTransactionAndInstrumentUntouched()
    {
        _adjustments.Setup(a => a.GetByIdWithDetailsAsync(AdjustmentId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(BuildAdjustment("Lost"));
        var sut = new RejectStockAdjustmentCommandHandler(_uow.Object, _currentUser.Object);

        var result = await sut.Handle(new RejectStockAdjustmentCommand(
            AdjustmentId,
            new Application.Features.Inventory.DTOs.RejectStockAdjustmentDto
            {
                RejectionReason = "Instrument located in aisle C during recount"
            }));

        result.IsSuccess.Should().BeTrue();
        result.Data!.Status.Should().Be("Rejected");
        result.Data.RejectionReason.Should().Be("Instrument located in aisle C during recount");
        result.Data.ReferenceTransactionId.Should().BeNull();

        _transactions.Verify(t => t.AddAsync(
            It.IsAny<InventoryTransaction>(), It.IsAny<CancellationToken>()), Times.Never);
        _instruments.Verify(i => i.UpdateAsync(
            It.IsAny<Instrument>(), It.IsAny<CancellationToken>()), Times.Never);
        _uow.Verify(u => u.ExecuteInTransactionAsync(
            It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Reject_AfterApprove_Returns409()
    {
        _adjustments.Setup(a => a.GetByIdWithDetailsAsync(AdjustmentId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(BuildAdjustment("Lost", "Approved"));
        var sut = new RejectStockAdjustmentCommandHandler(_uow.Object, _currentUser.Object);

        var result = await sut.Handle(new RejectStockAdjustmentCommand(
            AdjustmentId,
            new Application.Features.Inventory.DTOs.RejectStockAdjustmentDto
            {
                RejectionReason = "Too late"
            }));

        result.StatusCode.Should().Be(409);
    }

    [Theory]
    [InlineData(true)] // UT-ADJ-026
    [InlineData(false)]
    public async Task Review_RejectsAnonymousUserBeforeRepositoryAccess(bool approve)
    {
        _currentUser.SetupGet(u => u.IsAuthenticated).Returns(false);
        var result = approve
            ? await new ApproveStockAdjustmentCommandHandler(_uow.Object, _currentUser.Object).Handle(new(AdjustmentId))
            : await new RejectStockAdjustmentCommandHandler(_uow.Object, _currentUser.Object).Handle(new(AdjustmentId, new()
            {
                RejectionReason = "x"
            }));
        result.StatusCode.Should().Be(401);
        _adjustments.VerifyNoOtherCalls();
    }

    [Theory]
    [InlineData("x", null, 404)] // UT-ADJ-031
    [InlineData("x", "Rejected", 409)] // UT-ADJ-032
    public async Task Reject_InvalidReasonOrStateMakesNoChanges(string reason, string? status, int code)
    {
        _adjustments.Setup(a => a.GetByIdWithDetailsAsync(AdjustmentId, default))
            .ReturnsAsync(status == null ? null : BuildAdjustment("Lost", status));
        var result = await new RejectStockAdjustmentCommandHandler(_uow.Object, _currentUser.Object)
            .Handle(new(AdjustmentId, new()
            {
                RejectionReason = reason
            }));
        result.StatusCode.Should().Be(code);
        _adjustments.Verify(a => a.UpdateAsync(It.IsAny<StockAdjustment>(), default), Times.Never);
        _transactions.Verify(t => t.AddAsync(It.IsAny<InventoryTransaction>(), default), Times.Never);
    }

    [Theory]
    [InlineData("")] // UT-ADJ-033
    [InlineData(" ")] // UT-ADJ-034
    public void Reject_ValidatesReasonBeforeDispatch(string reason)
    {
        var command = new RejectStockAdjustmentCommand(AdjustmentId, new()
        {
            RejectionReason = reason
        });
        var validation = new RejectStockAdjustmentCommandValidator().Validate(command);
        validation.Errors.Should().ContainSingle().Which.PropertyName.Should().Be("Dto.RejectionReason");
    }

    [Theory]
    [InlineData(1000, true)] // UT-ADJ-035
    [InlineData(1001, false)] // UT-ADJ-036
    public void Reject_ReasonLengthBoundary(int length, bool expected)
    {
        var command = new RejectStockAdjustmentCommand(AdjustmentId, new()
        {
            RejectionReason = new string('a', length)
        });

        new RejectStockAdjustmentCommandValidator().Validate(command).IsValid.Should().Be(expected);
    }

    [Fact] // UT-ADJ-027, UT-INV-023
    public async Task ApprovingTwice_WritesOneTransaction()
    {
        var adjustment = BuildAdjustment("Lost");
        _adjustments.Setup(r => r.GetByIdWithDetailsAsync(AdjustmentId, default)).ReturnsAsync(adjustment);
        _instruments.Setup(r => r.GetByIdAsync(InstrumentId)).ReturnsAsync(BuildInstrument());
        var handler = new ApproveStockAdjustmentCommandHandler(_uow.Object, _currentUser.Object);
        (await handler.Handle(new(AdjustmentId))).StatusCode.Should().Be(200);
        (await handler.Handle(new(AdjustmentId))).StatusCode.Should().Be(409);
        _transactions.Verify(t => t.AddAsync(It.IsAny<InventoryTransaction>(), default), Times.Once);
    }
}
