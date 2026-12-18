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
/// Unit tests for <see cref="GetInventoryTransactionsPagedQueryHandler"/> —
/// covers the searchable append-only movement log (specs/api-contracts.md §4.4,
/// FE2.1 UC-11):
///   - Filters reach the repository unchanged and map onto the DTO
///   - page &lt; 1 clamps to 1, pageSize &lt; 1 → 20 and &gt; 100 → 100
///   - Total comes from the dedicated CountAsync, not from the page size
///   - An empty log is a successful empty page, not a 404
///   - Navigation is projected to display codes so the FE never joins
/// </summary>
public sealed class GetInventoryTransactionsPagedQueryTests
{
    private readonly Mock<IInventoryTransactionRepository> _transactions =
        new(MockBehavior.Loose);

    private GetInventoryTransactionsPagedQueryHandler Sut => new(_transactions.Object);

    private static InventoryTransaction BuildTransaction(
        long id,
        string type,
        DateTime date,
        long instrumentId = 100) => new()
        {
            InventoryTransactionId = id,
            InstrumentId = instrumentId,
            TransactionType = type,
            TransactionDate = date,
            FromLocationId = 10,
            FromLocation = new WarehouseLocation { LocationId = 10, LocationCode = "A-02" },
            ToLocationId = 20,
            ToLocation = new WarehouseLocation { LocationId = 20, LocationCode = "B-01" },
            PerformedBy = 7,
            PerformedByUser = new User { UserId = 7, Username = "warehouse.staff", FullName = "Nguyễn Văn An" },
            Instrument = new Instrument { InstrumentId = instrumentId, InventoryNumber = "INS-20260307-0001" },
            Notes = "Moved to service floor"
        };

    [Fact]
    public async Task Handle_ProjectsNavigationOntoDto()
    {
        _transactions.Setup(t => t.CountAsync(
                It.IsAny<long?>(),
                    It.IsAny<string?>(),
                    It.IsAny<DateTime?>(),
                It.IsAny<DateTime?>(),
                    It.IsAny<long?>(),
                    It.IsAny<long?>(),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(1);
        _transactions.Setup(t => t.GetAllAsync(
                It.IsAny<long?>(),
                    It.IsAny<string?>(),
                    It.IsAny<DateTime?>(),
                It.IsAny<DateTime?>(),
                    It.IsAny<long?>(),
                    It.IsAny<long?>(),
                It.IsAny<int>(),
                    It.IsAny<int>(),
                    It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<InventoryTransaction>
            {
                BuildTransaction(41, "TransferOut", new DateTime(2026, 3, 7, 10, 30, 0, DateTimeKind.Utc))
            });

        var result = await Sut.Handle(new GetInventoryTransactionsPagedQuery());

        result.IsSuccess.Should().BeTrue();
        result.StatusCode.Should().Be(200);
        var item = result.Data!.Items.Should().ContainSingle().Subject;
        item.InventoryTransactionId.Should().Be(41);
        item.InventoryNumber.Should().Be("INS-20260307-0001");
        item.TransactionType.Should().Be("TransferOut");
        item.FromLocationCode.Should().Be("A-02");
        item.ToLocationCode.Should().Be("B-01");
        item.PerformedByUsername.Should().Be("warehouse.staff");
        item.PerformedByFullName.Should().Be("Nguyễn Văn An");
        item.Notes.Should().Be("Moved to service floor");
    }

    [Fact]
    public async Task Handle_PassesEveryFilterThroughToRepository()
    {
        var from = new DateTime(2026, 3, 1, 0, 0, 0, DateTimeKind.Utc);
        var to = new DateTime(2026, 3, 31, 23, 59, 59, DateTimeKind.Utc);

        _transactions.Setup(t => t.CountAsync(
                It.IsAny<long?>(),
                    It.IsAny<string?>(),
                    It.IsAny<DateTime?>(),
                It.IsAny<DateTime?>(),
                    It.IsAny<long?>(),
                    It.IsAny<long?>(),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(0);
        _transactions.Setup(t => t.GetAllAsync(
                It.IsAny<long?>(),
                    It.IsAny<string?>(),
                    It.IsAny<DateTime?>(),
                It.IsAny<DateTime?>(),
                    It.IsAny<long?>(),
                    It.IsAny<long?>(),
                It.IsAny<int>(),
                    It.IsAny<int>(),
                    It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<InventoryTransaction>());

        await Sut.Handle(new GetInventoryTransactionsPagedQuery(
            InstrumentId: 100,
                TransactionType: "Adjustment",
            From: from,
                To: to,
                PerformedBy: 7,
            Page: 3,
                PageSize: 50));

        _transactions.Verify(t => t.GetAllAsync(
            100, "Adjustment", from, to, null, 7, 3, 50, It.IsAny<CancellationToken>()),
            Times.Once);
        _transactions.Verify(t => t.CountAsync(
            100, "Adjustment", from, to, null, 7, It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Theory]
    [InlineData(0, 10, 1, 10)]   // page below 1 clamps to the first page
    [InlineData(-5, 20, 1, 20)] // negative page clamps too
    [InlineData(2, 0, 2, 20)]   // pageSize below 1 falls back to the default
    [InlineData(2, 999, 2, 100)] // pageSize above the cap is clamped
    public async Task Handle_ClampsPagingArguments(
        int page,
            int pageSize,
            int expectedPage,
            int expectedPageSize)
    {
        _transactions.Setup(t => t.CountAsync(
                It.IsAny<long?>(),
                    It.IsAny<string?>(),
                    It.IsAny<DateTime?>(),
                It.IsAny<DateTime?>(),
                    It.IsAny<long?>(),
                    It.IsAny<long?>(),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(0);
        _transactions.Setup(t => t.GetAllAsync(
                It.IsAny<long?>(),
                    It.IsAny<string?>(),
                    It.IsAny<DateTime?>(),
                It.IsAny<DateTime?>(),
                    It.IsAny<long?>(),
                    It.IsAny<long?>(),
                It.IsAny<int>(),
                    It.IsAny<int>(),
                    It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<InventoryTransaction>());

        var result = await Sut.Handle(new GetInventoryTransactionsPagedQuery(
            Page: page, PageSize: pageSize));

        result.Data!.Page.Should().Be(expectedPage);
        result.Data.PageSize.Should().Be(expectedPageSize);
        _transactions.Verify(t => t.GetAllAsync(
            It.IsAny<long?>(),
                It.IsAny<string?>(),
                It.IsAny<DateTime?>(),
            It.IsAny<DateTime?>(),
                It.IsAny<long?>(),
                It.IsAny<long?>(),
            expectedPage,
                expectedPageSize,
                It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Fact]
    public async Task Handle_TotalComesFromCount_NotFromPageSize()
    {
        _transactions.Setup(t => t.CountAsync(
                It.IsAny<long?>(),
                    It.IsAny<string?>(),
                    It.IsAny<DateTime?>(),
                It.IsAny<DateTime?>(),
                    It.IsAny<long?>(),
                    It.IsAny<long?>(),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(250);
        _transactions.Setup(t => t.GetAllAsync(
                It.IsAny<long?>(),
                    It.IsAny<string?>(),
                    It.IsAny<DateTime?>(),
                It.IsAny<DateTime?>(),
                    It.IsAny<long?>(),
                    It.IsAny<long?>(),
                It.IsAny<int>(),
                    It.IsAny<int>(),
                    It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<InventoryTransaction>
            {
                BuildTransaction(41, "Receipt", new DateTime(2026, 3, 1, 8, 0, 0, DateTimeKind.Utc))
            });

        var result = await Sut.Handle(new GetInventoryTransactionsPagedQuery(Page: 2, PageSize: 20));

        result.Data!.Total.Should().Be(250);
        result.Data.TotalPages.Should().Be(13);
        result.Data.HasPreviousPage.Should().BeTrue();
        result.Data.HasNextPage.Should().BeTrue();
    }

    [Fact]
    public async Task Handle_NoMatchingRows_ReturnsEmptyPageWith200()
    {
        _transactions.Setup(t => t.CountAsync(
                It.IsAny<long?>(),
                    It.IsAny<string?>(),
                    It.IsAny<DateTime?>(),
                It.IsAny<DateTime?>(),
                    It.IsAny<long?>(),
                    It.IsAny<long?>(),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(0);
        _transactions.Setup(t => t.GetAllAsync(
                It.IsAny<long?>(),
                    It.IsAny<string?>(),
                    It.IsAny<DateTime?>(),
                It.IsAny<DateTime?>(),
                    It.IsAny<long?>(),
                    It.IsAny<long?>(),
                It.IsAny<int>(),
                    It.IsAny<int>(),
                    It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<InventoryTransaction>());

        var result = await Sut.Handle(new GetInventoryTransactionsPagedQuery(TransactionType: "NoSuchType"));

        // An append-only log searched with an unknown type is a valid empty result,
        // not a failure — the value is intentionally not whitelisted.
        result.IsSuccess.Should().BeTrue();
        result.StatusCode.Should().Be(200);
        result.Data!.Items.Should().BeEmpty();
        result.Data.Total.Should().Be(0);
        result.Data.TotalPages.Should().Be(0);
        result.Data.HasNextPage.Should().BeFalse();
    }

    [Fact]
    public async Task Handle_NavigationNotLoaded_StillMapsWithoutThrowing()
    {
        _transactions.Setup(t => t.CountAsync(
                It.IsAny<long?>(),
                    It.IsAny<string?>(),
                    It.IsAny<DateTime?>(),
                It.IsAny<DateTime?>(),
                    It.IsAny<long?>(),
                    It.IsAny<long?>(),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(1);
        _transactions.Setup(t => t.GetAllAsync(
                It.IsAny<long?>(),
                    It.IsAny<string?>(),
                    It.IsAny<DateTime?>(),
                It.IsAny<DateTime?>(),
                    It.IsAny<long?>(),
                    It.IsAny<long?>(),
                It.IsAny<int>(),
                    It.IsAny<int>(),
                    It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<InventoryTransaction>
            {
                // A bare row, as a projection without Include would return.
                new InventoryTransaction
                {
                    InventoryTransactionId = 99,
                    InstrumentId = 100,
                    TransactionType = "Adjustment",
                    TransactionDate = new DateTime(2026, 3, 7, 9, 0, 0, DateTimeKind.Utc)
                }
            });

        var result = await Sut.Handle(new GetInventoryTransactionsPagedQuery());

        var item = result.Data!.Items.Should().ContainSingle().Subject;
        item.TransactionType.Should().Be("Adjustment");
        item.InventoryNumber.Should().BeEmpty();
        item.FromLocationCode.Should().BeNull();
        item.PerformedByUsername.Should().BeNull();
        item.PerformedByFullName.Should().BeNull();
    }
}
