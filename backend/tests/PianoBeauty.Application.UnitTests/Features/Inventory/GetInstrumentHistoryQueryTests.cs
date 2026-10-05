using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using FluentAssertions;
using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

/// <summary>
/// Unit tests for <see cref="GetInstrumentHistoryQueryHandler"/> — covers the
/// per-instrument movement timeline (FE1.2 / UC-06, specs/api-contracts.md §3.5):
///   - Entries come back oldest-first, which is what the FE timeline renders
///   - Warehouse name and location code are merged into one display label
///   - Unknown instrument → 404; instrument without movements → 200 empty list
///   - The handler is read-only: it never appends, updates or deletes (AGENT.md §4)
/// </summary>
public sealed class GetInstrumentHistoryQueryTests
{
    private const long InstrumentId = 100;

    private readonly Mock<IUnitOfWork> _uow = new(MockBehavior.Loose);
    private readonly Mock<IInstrumentRepository> _instruments = new(MockBehavior.Loose);
    private readonly Mock<IInventoryTransactionRepository> _transactions = new(MockBehavior.Loose);

    private GetInstrumentHistoryQueryHandler Sut => new(_uow.Object);

    public GetInstrumentHistoryQueryTests()
    {
        _uow.Setup(u => u.Instruments).Returns(_instruments.Object);
        _uow.Setup(u => u.InventoryTransactions).Returns(_transactions.Object);
        _instruments.Setup(i => i.GetByIdAsync(InstrumentId)).ReturnsAsync(new Instrument
        {
            InstrumentId = InstrumentId,
            InventoryNumber = "INS-20260307-0001",
            Status = "Available"
        });
    }

    private static InventoryTransaction BuildTransaction(
        long id, string type, DateTime date, long? fromLocationId, long? toLocationId) => new()
    {
        InventoryTransactionId = id,
        InstrumentId = InstrumentId,
        TransactionType = type,
        TransactionDate = date,
        FromWarehouseId = fromLocationId.HasValue ? 1 : null,
        FromWarehouse = fromLocationId.HasValue
            ? new Warehouse { WarehouseId = 1, WarehouseName = "Main Warehouse" }
            : null,
        FromLocationId = fromLocationId,
        FromLocation = fromLocationId.HasValue
            ? new WarehouseLocation { LocationId = fromLocationId.Value, LocationCode = "A-02" }
            : null,
        ToWarehouseId = toLocationId.HasValue ? 2 : null,
        ToWarehouse = toLocationId.HasValue
            ? new Warehouse { WarehouseId = 2, WarehouseName = "Service" }
            : null,
        ToLocationId = toLocationId,
        ToLocation = toLocationId.HasValue
            ? new WarehouseLocation { LocationId = toLocationId.Value, LocationCode = "B-01" }
            : null,
        PerformedBy = 7,
        PerformedByUser = new User { UserId = 7, Username = "warehouse.staff" }
    };

    private void SeedHistory(params InventoryTransaction[] transactions) =>
        _transactions
            .Setup(t => t.GetByInstrumentAsync(InstrumentId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(transactions.ToList());

    [Fact]
    public async Task Handle_ReturnsTimelineOldestFirst()
    {
        // Deliberately seeded out of order to prove the handler sorts.
        SeedHistory(
            BuildTransaction(42, "TransferIn", new DateTime(2026, 3, 7, 11, 0, 0, DateTimeKind.Utc), null, 20),
            BuildTransaction(40, "Receipt", new DateTime(2026, 3, 7, 9, 0, 0, DateTimeKind.Utc), null, 10),
            BuildTransaction(41, "TransferOut", new DateTime(2026, 3, 7, 10, 30, 0, DateTimeKind.Utc), 10, null));

        var result = await Sut.Handle(new GetInstrumentHistoryQuery(InstrumentId));

        result.IsSuccess.Should().BeTrue();
        result.StatusCode.Should().Be(200);
        var entries = result.Data!;
        entries.Select(e => e.TransactionType)
            .Should().ContainInOrder("Receipt", "TransferOut", "TransferIn");
        entries.Select(e => e.OccurredAt).Should().BeInAscendingOrder();
    }

    [Fact]
    public async Task Handle_MergesWarehouseNameAndLocationCode()
    {
        SeedHistory(
            BuildTransaction(41, "TransferOut", new DateTime(2026, 3, 7, 10, 30, 0, DateTimeKind.Utc), 10, null));

        var result = await Sut.Handle(new GetInstrumentHistoryQuery(InstrumentId));

        var entry = result.Data!.Should().ContainSingle().Subject;
        entry.FromLocation.Should().Be("Main Warehouse / A-02");
        entry.ToLocation.Should().BeNull();
        entry.PerformedByUsername.Should().Be("warehouse.staff");
    }

    [Fact]
    public async Task Handle_UnknownInstrument_Returns404()
    {
        _instruments.Setup(i => i.GetByIdAsync(999_999)).ReturnsAsync((Instrument?)null);

        var result = await Sut.Handle(new GetInstrumentHistoryQuery(999_999));

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(404);
        _transactions.Verify(t => t.GetByInstrumentAsync(
            It.IsAny<long>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_InstrumentWithoutMovements_ReturnsEmptyListWith200()
    {
        // A freshly instrumented item has no movement rows yet; that is a valid
        // state, so the timeline is empty rather than missing.
        SeedHistory();

        var result = await Sut.Handle(new GetInstrumentHistoryQuery(InstrumentId));

        result.IsSuccess.Should().BeTrue();
        result.StatusCode.Should().Be(200);
        result.Data.Should().BeEmpty();
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public async Task Handle_NonPositiveInstrumentId_Returns400(long instrumentId)
    {
        var result = await Sut.Handle(new GetInstrumentHistoryQuery(instrumentId));

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(400);
        _instruments.Verify(i => i.GetByIdAsync(It.IsAny<long>()), Times.Never);
    }

    [Fact]
    public async Task Handle_IsReadOnly_NeverWritesToTheLog()
    {
        SeedHistory(
            BuildTransaction(40, "Receipt", new DateTime(2026, 3, 7, 9, 0, 0, DateTimeKind.Utc), null, 10));

        await Sut.Handle(new GetInstrumentHistoryQuery(InstrumentId));

        // The append-only log must only ever be added to, never mutated.
        _transactions.Verify(t => t.AddAsync(
            It.IsAny<InventoryTransaction>(), It.IsAny<CancellationToken>()), Times.Never);
        _uow.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_NavigationNotLoaded_LeavesLocationLabelsNull()
    {
        _transactions
            .Setup(t => t.GetByInstrumentAsync(InstrumentId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<InventoryTransaction>
            {
                new InventoryTransaction
                {
                    InventoryTransactionId = 43,
                    InstrumentId = InstrumentId,
                    TransactionType = "Adjustment",
                    TransactionDate = new DateTime(2026, 3, 8, 9, 0, 0, DateTimeKind.Utc),
                    Notes = "Hammer felt torn"
                }
            });

        var result = await Sut.Handle(new GetInstrumentHistoryQuery(InstrumentId));

        var entry = result.Data!.Should().ContainSingle().Subject;
        entry.FromLocation.Should().BeNull();
        entry.ToLocation.Should().BeNull();
        entry.Notes.Should().Be("Hammer felt torn");
    }
}
