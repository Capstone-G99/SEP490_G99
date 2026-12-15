using FluentAssertions;
using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Instruments.Commands;
using PianoBeauty.Application.Features.Instruments.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

/// <summary>
/// Unit tests for <see cref="TransferInventoryCommandHandler"/> — covers UC-16
/// rules and the AGENT.md §4 append-only contract:
///   - Caller must be authenticated (401)
///   - Instrument must exist (404)
///   - Terminal statuses Sold / Scrapped cannot be moved (409)
///   - Target location must exist (404) and be active (409)
///   - Target location must be an empty instrument location (409)
///   - Moving to the current location is rejected (400)
///   - On success: a paired TransferOut / TransferIn is appended and the
///     instrument's warehouse + location are updated in the same transaction
/// </summary>
public sealed class TransferInventoryCommandTests
{
    private const long UserId = 42;
    private const long FromLocationId = 10;
    private const long ToLocationId = 20;

    private readonly Mock<IUnitOfWork> _uow = new(MockBehavior.Loose);
    private readonly Mock<IInstrumentRepository> _instruments = new(MockBehavior.Loose);
    private readonly Mock<IWarehouseLocationRepository> _locations = new(MockBehavior.Loose);
    private readonly Mock<IInventoryTransactionRepository> _transactions = new(MockBehavior.Loose);
    private readonly Mock<ICurrentUserService> _currentUser = new(MockBehavior.Loose);
    private TransferInventoryCommandHandler Sut => new(_uow.Object, _currentUser.Object);

    private long _nextTransactionId = 900;

    public TransferInventoryCommandTests()
    {
        _uow.Setup(u => u.Instruments).Returns(_instruments.Object);
        _uow.Setup(u => u.WarehouseLocations).Returns(_locations.Object);
        _uow.Setup(u => u.InventoryTransactions).Returns(_transactions.Object);
        _currentUser.Setup(c => c.IsAuthenticated).Returns(true);
        _currentUser.Setup(c => c.UserId).Returns(UserId);

        _transactions
            .Setup(t => t.AddAsync(It.IsAny<InventoryTransaction>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((InventoryTransaction tx, CancellationToken _) =>
            {
                tx.InventoryTransactionId = _nextTransactionId++;
                return tx;
            });
        _instruments
            .Setup(i => i.UpdateAsync(It.IsAny<Instrument>(), It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);
        _locations
            .Setup(l => l.GetByIdForUpdateAsync(
                ToLocationId,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(BuildTargetLocation());
        _instruments
            .Setup(i => i.GetOccupiedLocationIdsAsync(
                It.IsAny<IEnumerable<long>>(),
                It.IsAny<long?>(),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(new HashSet<long>());
        _uow.Setup(u => u.ExecuteInTransactionAsync(
                It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()))
            .Returns((Func<CancellationToken, Task> operation, CancellationToken _) => operation(CancellationToken.None));
    }

    private static Instrument BuildInstrument(string status = "Available", long? locationId = FromLocationId) => new()
    {
        InstrumentId = 100,
        InventoryNumber = "INS-20260307-0001",
        InstrumentTypeId = 2,
        ModelId = 3,
        Condition = "Used",
        Status = status,
        LocationId = locationId
    };

    private static WarehouseLocation BuildTargetLocation(
        bool isActive = true,
        string locationType = "INSTRUMENT") => new()
    {
        LocationId = ToLocationId,
        LocationCode = "B-01",
        LocationType = locationType,
        IsActive = isActive
    };

    private Task SeedHappyPath()
    {
        _instruments.Setup(i => i.GetByIdAsync(100)).ReturnsAsync(BuildInstrument());
        _locations.Setup(l => l.GetByIdAsync(ToLocationId)).ReturnsAsync(BuildTargetLocation());
        return Task.CompletedTask;
    }

    [Fact]
    public async Task Assignment_PendingTransfer_PreservesLocationAndDoesNotMarkForDisposal()
    {
        var instrument = BuildInstrument("Out-for-repair");
        _instruments.Setup(i => i.GetByIdAsync(100)).ReturnsAsync(instrument);
        var command = new UpdateInstrumentStatusCommand(100, new UpdateInstrumentStatusDto
        {
            Status = "PendingDisposalTransfer"
        });
        (await new UpdateInstrumentStatusCommandValidator().ValidateAsync(command)).IsValid.Should().BeTrue();

        var result = await new UpdateInstrumentStatusCommandHandler(_instruments.Object).Handle(command);

        result.IsSuccess.Should().BeTrue();
        instrument.LocationId.Should().Be(FromLocationId);
        instrument.Condition.Should().Be("Used");
        instrument.Status.Should().Be("PendingDisposalTransfer");
        _instruments.Verify(i => i.MarkForDisposalAsync(It.IsAny<Instrument>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_ConfirmedDisposalTransfer_ChangesStatusAndLocationTogether()
    {
        var instrument = BuildInstrument("PendingDisposalTransfer");
        _instruments.Setup(i => i.GetByIdAsync(100)).ReturnsAsync(instrument);
        _locations.Setup(l => l.GetByIdAsync(ToLocationId)).ReturnsAsync(BuildTargetLocation());

        var result = await Sut.Handle(new TransferInventoryCommand(new TransferInventoryDto
        {
            InstrumentId = 100,
            ToLocationId = ToLocationId
        }));

        result.IsSuccess.Should().BeTrue();
        instrument.LocationId.Should().Be(ToLocationId);
        instrument.Status.Should().Be("PendingDisposal");
        instrument.Condition.Should().Be("Unrepairable");
        _transactions.Verify(t => t.AddAsync(It.IsAny<InventoryTransaction>(), It.IsAny<CancellationToken>()), Times.Exactly(2));
    }

    [Fact]
    public async Task Handle_MovesInstrument_AppendsPairedTransferTransactions()
    {
        await SeedHappyPath();
                var result = await Sut.Handle(new TransferInventoryCommand(new TransferInventoryDto
        {
            InstrumentId = 100,
            ToLocationId = ToLocationId,
            Notes = "Move to service floor"
        }));

        result.IsSuccess.Should().BeTrue();
        result.StatusCode.Should().Be(201);
        result.Data!.InventoryNumber.Should().Be("INS-20260307-0001");
        result.Data.FromLocationId.Should().Be(FromLocationId);
        result.Data.ToLocationId.Should().Be(ToLocationId);
        result.Data.TransferOutTransactionId.Should().NotBe(result.Data.TransferInTransactionId);

        _transactions.Verify(t => t.AddAsync(
            It.Is<InventoryTransaction>(x =>
                x.TransactionType == "TransferOut" &&
                x.FromLocationId == FromLocationId &&
                x.ToLocationId == null),
            It.IsAny<CancellationToken>()), Times.Once);

        _transactions.Verify(t => t.AddAsync(
            It.Is<InventoryTransaction>(x =>
                x.TransactionType == "TransferIn" &&
                x.ToLocationId == ToLocationId &&
                x.FromLocationId == null),
            It.IsAny<CancellationToken>()), Times.Once);

        _instruments.Verify(i => i.UpdateAsync(
            It.Is<Instrument>(x => x.LocationId == ToLocationId),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_Unauthenticated_Returns401()
    {
        _currentUser.Setup(c => c.IsAuthenticated).Returns(false);
                var result = await Sut.Handle(new TransferInventoryCommand(new TransferInventoryDto
        {
            InstrumentId = 100,
            ToLocationId = ToLocationId
        }));

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(401);
        _uow.Verify(u => u.ExecuteInTransactionAsync(
            It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_UnknownInstrument_Returns404()
    {
        _instruments.Setup(i => i.GetByIdAsync(999)).ReturnsAsync((Instrument?)null);
                var result = await Sut.Handle(new TransferInventoryCommand(new TransferInventoryDto
        {
            InstrumentId = 999,
            ToLocationId = ToLocationId
        }));

        result.StatusCode.Should().Be(404);
    }

    [Theory]
    [InlineData("Sold")]
    [InlineData("Scrapped")]
    [InlineData("Dispatching")]
    public async Task Handle_TerminalInstrumentStatus_Returns409(string status)
    {
        _instruments.Setup(i => i.GetByIdAsync(100)).ReturnsAsync(BuildInstrument(status));
                var result = await Sut.Handle(new TransferInventoryCommand(new TransferInventoryDto
        {
            InstrumentId = 100,
            ToLocationId = ToLocationId
        }));

        result.StatusCode.Should().Be(409);
        _transactions.Verify(t => t.AddAsync(
            It.IsAny<InventoryTransaction>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_TargetLocationMissing_Returns404()
    {
        _instruments.Setup(i => i.GetByIdAsync(100)).ReturnsAsync(BuildInstrument());
        _locations.Setup(l => l.GetByIdAsync(ToLocationId)).ReturnsAsync((WarehouseLocation?)null);
                var result = await Sut.Handle(new TransferInventoryCommand(new TransferInventoryDto
        {
            InstrumentId = 100,
            ToLocationId = ToLocationId
        }));

        result.StatusCode.Should().Be(404);
    }

    [Fact]
    public async Task Handle_TargetLocationInactive_Returns409()
    {
        _instruments.Setup(i => i.GetByIdAsync(100)).ReturnsAsync(BuildInstrument());
        _locations.Setup(l => l.GetByIdAsync(ToLocationId))
            .ReturnsAsync(BuildTargetLocation(isActive: false));
                var result = await Sut.Handle(new TransferInventoryCommand(new TransferInventoryDto
        {
            InstrumentId = 100,
            ToLocationId = ToLocationId
        }));

        result.StatusCode.Should().Be(409);
    }

    [Fact]
    public async Task Handle_TargetLocationIsNotForInstrument_Returns409()
    {
        _instruments.Setup(i => i.GetByIdAsync(100)).ReturnsAsync(BuildInstrument());
        _locations.Setup(l => l.GetByIdAsync(ToLocationId))
            .ReturnsAsync(BuildTargetLocation(locationType: "SPARE_PART"));

        var result = await Sut.Handle(new TransferInventoryCommand(new TransferInventoryDto
        {
            InstrumentId = 100,
            ToLocationId = ToLocationId
        }));

        result.StatusCode.Should().Be(409);
        _uow.Verify(u => u.ExecuteInTransactionAsync(
            It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_TargetLocationOccupied_Returns409WithoutWritingTransactions()
    {
        await SeedHappyPath();
        _instruments
            .Setup(i => i.GetOccupiedLocationIdsAsync(
                It.IsAny<IEnumerable<long>>(),
                100,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(new HashSet<long> { ToLocationId });

        var result = await Sut.Handle(new TransferInventoryCommand(new TransferInventoryDto
        {
            InstrumentId = 100,
            ToLocationId = ToLocationId
        }));

        result.StatusCode.Should().Be(409);
        result.Error.Should().Be("Vị trí kho đích đang có đàn");
        _transactions.Verify(t => t.AddAsync(
            It.IsAny<InventoryTransaction>(), It.IsAny<CancellationToken>()), Times.Never);
        _instruments.Verify(i => i.UpdateAsync(
            It.IsAny<Instrument>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_AlreadyAtTargetLocation_Returns400()
    {
        _instruments.Setup(i => i.GetByIdAsync(100))
            .ReturnsAsync(BuildInstrument(locationId: ToLocationId));
                var result = await Sut.Handle(new TransferInventoryCommand(new TransferInventoryDto
        {
            InstrumentId = 100,
            ToLocationId = ToLocationId
        }));

        result.StatusCode.Should().Be(400);
        _uow.Verify(u => u.ExecuteInTransactionAsync(
            It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_TargetReservedByReceiving_Returns409WithoutMovingInstrument()
    {
        await SeedHappyPath();
        _locations.Setup(l => l.GetWithCountAsync()).ReturnsAsync(
            new List<(WarehouseLocation, int, int)> { (BuildTargetLocation(), 1, 0) });
        var result = await Sut.Handle(new TransferInventoryCommand(new TransferInventoryDto
        { InstrumentId = 100, ToLocationId = ToLocationId }));
        result.StatusCode.Should().Be(409);
        _transactions.Verify(t => t.AddAsync(It.IsAny<InventoryTransaction>(), It.IsAny<CancellationToken>()), Times.Never);
        _instruments.Verify(i => i.UpdateAsync(It.IsAny<Instrument>(), It.IsAny<CancellationToken>()), Times.Never);
    }
}
