using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

public class StockAdjustmentQueryTests
{
    private readonly Mock<IStockAdjustmentRepository> _repository = new(MockBehavior.Strict);
    private readonly Mock<IUnitOfWork> _uow = new();

    public StockAdjustmentQueryTests() => _uow.SetupGet(u => u.StockAdjustments).Returns(_repository.Object);

    [Theory]
    [InlineData(1, 20, 1, 20)] // UT-ADJ-037
    [InlineData(0, 0, 1, 20)] // UT-ADJ-038
    [InlineData(1, 101, 1, 100)]
    public async Task Page_UsesClampedLimitsAndSeparateTotal(
        int page,
        int size,
        int expectedPage,
        int expectedSize)
    {
        var records = Enumerable
            .Range(1, Math.Min(25, expectedSize))
            .Select(id => new StockAdjustment { StockAdjustmentId = id })
                .ToList();
        _repository.Setup(r => r.CountAsync(null, null, null, null, null, default)).ReturnsAsync(25);
        _repository.Setup(r => r.GetAllAsync(null, null, null, null, null, expectedPage, expectedSize, default)).ReturnsAsync(records);
        var result = await new GetStockAdjustmentsPagedQueryHandler(_uow.Object).Handle(new(Page: page, PageSize: size));
        result.StatusCode.Should().Be(200);
        result.Data!.Page.Should().Be(expectedPage);
        result.Data.PageSize.Should().Be(expectedSize);
        result.Data.Total.Should().Be(25);
        result.Data.Items.Should().HaveCount(records.Count);
    }

    [Fact] // UT-ADJ-039, UT-ADJ-040 (handler filter forwarding), UT-ADJ-042
    public async Task Filters_AreIdenticalForCountAndPageAndSummaryMapsTheRow()
    {
        var from = new DateTime(2026, 11, 6);
        var to = new DateTime(2026, 11, 7);
        var row = new StockAdjustment
        {
            StockAdjustmentId = 4,
            AdjustmentCode = "ADJ-4",
            InstrumentId = 100,
            AdjustmentType = "Lost",
            Status = "Approved",
            Reason = "Missing",
            Quantity = 1,
            CreatedAt = from,
            ReviewedAt = to
        };
        _repository.Setup(r => r.CountAsync(100, "Lost", "Approved", from, to, default)).ReturnsAsync(1);
        _repository.Setup(r => r.GetAllAsync(100, "Lost", "Approved", from, to, 1, 20, default)).ReturnsAsync([row]);
        var result = await new GetStockAdjustmentsPagedQueryHandler(_uow.Object).Handle(new(100, "Lost", "Approved", from, to));
        result.Data!.Total.Should().Be(1);
        var dto = result.Data.Items.Should().ContainSingle().Subject;
        dto.Should().BeEquivalentTo(new
        {
            row.AdjustmentCode,
            row.InstrumentId,
            row.AdjustmentType,
            row.Quantity,
            row.Reason,
            row.Status,
            row.CreatedAt,
            row.ReviewedAt
        });
        _repository.VerifyAll();
    }

    [Theory]
    [InlineData("Pending", null)] // UT-ADJ-045
    [InlineData("Approved", 80)] // UT-ADJ-043, UT-ADJ-045
    public async Task Detail_MapsUserNamesAndOptionalTransaction(string status, int? transaction)
    {
        var row = new StockAdjustment
        {
            StockAdjustmentId = 40,
            AdjustmentCode = "ADJ-40",
            InstrumentId = 100,
            Instrument = new() { InventoryNumber = "INS-100" },
            CreatedByUser = new() { Username = "staff" },
            ReviewedByUser = transaction.HasValue ? new() { Username = "owner" } : null,
            Status = status,
            ReferenceTransactionId = transaction
        };
        _repository.Setup(r => r.GetByIdWithDetailsAsync(40, default)).ReturnsAsync(row);
        var result = await new GetStockAdjustmentByIdQueryHandler(_uow.Object).Handle(new(40));
        result.StatusCode.Should().Be(200);
        var dto = result.Data!;
        dto.AdjustmentCode.Should().Be("ADJ-40");
        dto.InstrumentInventoryNumber.Should().Be("INS-100");
        dto.CreatedByUsername.Should().Be("staff");
        dto.ReviewedByUsername.Should().Be(transaction.HasValue ? "owner" : null);
        dto.ReferenceTransactionId.Should().Be(transaction);
        dto.RejectionReason.Should().BeNull();
    }

    [Fact] // UT-ADJ-044
    public async Task MissingDetail_ReturnsNotFound()
    {
        _repository.Setup(r => r.GetByIdWithDetailsAsync(999999, default)).ReturnsAsync((StockAdjustment?)null);
        var result = await new GetStockAdjustmentByIdQueryHandler(_uow.Object).Handle(new(999999));
        result.StatusCode.Should().Be(404);
        result.Error.Should().Be("Không tìm thấy phiếu điều chỉnh");
    }
}
