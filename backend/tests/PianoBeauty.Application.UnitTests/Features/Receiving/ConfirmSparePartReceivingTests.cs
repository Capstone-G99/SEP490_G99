using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

public class ConfirmSparePartReceivingTests
{
    private readonly Mock<IUnitOfWork> _uow = new();
    private readonly Mock<ICurrentUserService> _user = new();
    private readonly Mock<ISparePartRepository> _parts = new();
    private readonly Batch _batch = new() { BatchId = 10, BatchItems = [new() { BatchItemId = 11, IsSparePart = true, SparePartId = 4, Quantity = 3 }] };
    private readonly ReceivingRecord _record = new()
    {
        ReceivingRecordId = 1,
        Status = "Draft",
        BatchId = 10,
        QuantityEntries = [new() { BatchItemId = 11, Quantity = 3, LocationId = 7 }]
    };
    private readonly SparePart _part = new() { SparePartId = 4, PartName = "Key", PartCode = "K", StockQuantity = 5 };
    private readonly ConfirmSparePartReceivingCommandHandler _handler;

    public ConfirmSparePartReceivingTests()
    {
        _record.Batch = _batch;
        _user.SetupGet(u => u.IsAuthenticated).Returns(true);
        _user.SetupGet(u => u.UserId).Returns(2L);
        var batches = new Mock<IBatchRepository>();
        batches.Setup(r => r.GetByIdWithInstrumentsAsync(10)).ReturnsAsync(_batch);
        batches.Setup(r => r.GetByParentBatchIdAsync(10)).ReturnsAsync([]);
        var records = new Mock<IReceivingRecordRepository>();
        records.Setup(r => r.GetByIdWithDetailsAsync(1, default)).ReturnsAsync(_record);
        _parts.Setup(r => r.GetByIdAsync(4, default)).ReturnsAsync(_part);
        _parts.Setup(r => r.GetAllAsync(null, null, null, default)).ReturnsAsync([_part]);
        _uow.SetupGet(u => u.ReceivingRecords).Returns(records.Object);
        _uow.SetupGet(u => u.Batches).Returns(batches.Object);
        _uow.SetupGet(u => u.SpareParts).Returns(_parts.Object);
        _uow.Setup(u => u.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), default))
            .Returns((Func<CancellationToken, Task> operation, CancellationToken token) => operation(token));
        _handler = new(_uow.Object, _user.Object);
    }

    [Fact] // UT-REC-060, UT-INSP-056
    public async Task FullReceipt_CompletesPurchaseOrderAndStoresReceivedStock()
    {
        var result = await _handler.Handle(new(1), default);
        result.StatusCode.Should().Be(200);
        result.Data!.Status.Should().Be("Completed");
        _record.Status.Should().Be("Completed");
        _batch.Status.Should().Be("Completed");
        _part.StockQuantity.Should().Be(8);
        _part.LocationId.Should().Be(7);
        var update = result.Data.UpdatedParts.Should().ContainSingle().Subject;
        update.ReceivedQuantity.Should().Be(3);
        update.NewStockQuantity.Should().Be(8);
        _parts.Verify(r => r.UpdateAsync(_part, default), Times.Once);
    }

    [Theory]
    [InlineData("anonymous", 401)] // UT-REC-061, UT-INSP-061
    [InlineData("completed", 409)] // UT-REC-062, UT-INSP-060
    [InlineData("has unposted piano", 409)]
    [InlineData("no PO", 400)] // UT-REC-063, UT-INSP-059
    [InlineData("no spare items", 400)] // UT-REC-064, UT-INSP-058
    [InlineData("shortage", 400)] // UT-REC-065, UT-INSP-057
    [InlineData("deleted part", 409)] // UT-REC-066, UT-INSP-062
    public async Task InvalidReceipt_LeavesStockUnchanged(string scenario, int code)
    {
        switch (scenario)
        {
            case "anonymous":
                _user.SetupGet(u => u.IsAuthenticated).Returns(false);
                break;
            case "completed":
                _record.Status = "Completed";
                break;
            case "has unposted piano":
                _record.Instruments.Add(new ReceivingInstrument());
                break;
            case "no PO":
                _record.BatchId = null;
                break;
            case "no spare items":
                _batch.BatchItems.Single().IsSparePart = false;
                break;
            case "shortage":
                _record.QuantityEntries.Single().Quantity = 2;
                break;
            case "deleted part":
                _parts.Setup(r => r.GetByIdAsync(4, default)).ReturnsAsync((SparePart?)null);
                break;
        }
        var result = await _handler.Handle(new(1), default);
        result.StatusCode.Should().Be(code);
        _part.StockQuantity.Should().Be(5);
        _parts.Verify(r => r.UpdateAsync(It.IsAny<SparePart>(), default), Times.Never);
        _uow.Verify(u => u.SaveChangesAsync(default), Times.Never);
    }
}
