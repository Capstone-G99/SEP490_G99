using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

public class DecideQuantityDiscrepancyTests
{
    private readonly Mock<IDiscrepancyReportRepository> _reports = new();
    private readonly Mock<IReceivingRecordRepository> _records = new();
    private readonly Mock<IBatchRepository> _batches = new();
    private readonly Mock<ICurrentUserService> _user = new();
    private readonly Mock<IUnitOfWork> _uow = new();
    private readonly DiscrepancyReport _report = new() { DiscrepancyReportId = 1, BatchId = 10, ReceivingRecordId = 5, Status = "PendingManager" };
    private readonly Batch _po = new() { BatchId = 10, BatchItems = [new BatchItem { BatchItemId = 3, Quantity = 5 }] };
    private readonly ReceivingRecord _record = new() { ReceivingRecordId = 5, Status = "AwaitingManager" };
    private readonly DecideQuantityDiscrepancyCommandHandler _handler;

    public DecideQuantityDiscrepancyTests()
    {
        _uow.Setup(u => u.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), default))
            .Returns((Func<CancellationToken, Task> action, CancellationToken token) => action(token));
        _user.SetupGet(u => u.UserId).Returns(20L);
        _reports.Setup(r => r.GetByIdAsync(1, default)).ReturnsAsync(_report);
        _records.Setup(r => r.GetByIdWithDetailsAsync(5, default)).ReturnsAsync(_record);
        _batches.Setup(r => r.GetByIdWithInstrumentsAsync(10)).ReturnsAsync(_po);
        _batches.Setup(r => r.AddAsync(It.IsAny<Batch>())).ReturnsAsync((Batch b) => { b.BatchId = 11; return b; });
        _handler = new(_reports.Object, _batches.Object, _records.Object, _user.Object, Mock.Of<IMediator>(), _uow.Object);
    }

    [Theory]
    [InlineData("AcceptActual", "AcceptedActual", "Completed")] // UT-DIS-018, 033
    [InlineData("RequestSupplement", "SupplementRequired", "WaitingSupplemental")] // UT-DIS-019
    public async Task ManagerDecision_UpdatesReportRecordAndPurchaseOrder(string decision, string reportStatus, string receivingStatus)
    {
        var result = await _handler.Handle(new(1, new()
        {
            Decision = decision,
            Notes = " "
        }), default);
        result.StatusCode.Should().Be(200);
        result.Data!.Status.Should().Be(reportStatus);
        result.Data.DecisionNotes.Should().BeNull();
        result.Data.ReviewedBy.Should().Be(20);
        _record.Status.Should().Be(receivingStatus);
        _po.Status.Should().Be(receivingStatus);
        if (decision == "RequestSupplement")
        {
            result.Data.SupplementalBatchCode.Should().StartWith("PO-SUP-");
            _report.SupplementalBatch!.ParentBatchId.Should().Be(10);
            _report.SupplementalBatch.BatchItems.Should().ContainSingle().Which.Quantity.Should().Be(5);
        }
        else
        {
            result.Data.SupplementalBatchId.Should().BeNull();
            _batches.Verify(r => r.AddAsync(It.IsAny<Batch>()), Times.Never);
        }
        _reports.Verify(r => r.UpdateAsync(_report, default), Times.Once);
    }

    [Theory]
    [InlineData(false, 1, "PendingManager", 5, 10, "AcceptActual", 401)] // UT-DIS-020
    [InlineData(true, 9999, "PendingManager", 5, 10, "AcceptActual", 404)] // UT-DIS-021
    [InlineData(true, 1, "AcceptedActual", 5, 10, "AcceptActual", 409)] // UT-DIS-022
    [InlineData(true, 1, "SupplementRequired", 5, 10, "AcceptActual", 409)] // UT-DIS-023
    [InlineData(true, 1, "PendingManager", 999, 10, "AcceptActual", 404)] // UT-DIS-024
    [InlineData(true, 1, "PendingManager", 5, 999, "AcceptActual", 404)] // UT-DIS-025
    [InlineData(true, 1, "PendingManager", 5, 10, "Reject", 400)] // UT-DIS-026
    public async Task InvalidDecisionContext_DoesNotSave(
        bool loggedIn,
        int id,
        string status,
        int recordId,
        int batchId,
        string decision,
        int code)
    {
        if (!loggedIn)
            _user.SetupGet(u => u.UserId).Returns((long?)null);
        _report.Status = status;
        _report.ReceivingRecordId = recordId;
        _report.BatchId = batchId;
        var result = await _handler.Handle(new(id, new()
        {
            Decision = decision
        }), default);
        result.StatusCode.Should().Be(code);
        _report.Status.Should().Be(status);
        _reports.Verify(r => r.UpdateAsync(It.IsAny<DiscrepancyReport>(), default), Times.Never);
    }

    [Fact] // UT-DIS-030
    public async Task MatchedQuantities_CannotCreateSupplement()
    {
        _record.QuantityEntries.Add(new ReceivingQuantityEntry { BatchItemId = 3, Quantity = 5 });
        var result = await _handler.Handle(new(1, new()
        {
            Decision = "RequestSupplement"
        }), default);
        result.StatusCode.Should().Be(409);
        _report.Status.Should().Be("PendingManager");
        _batches.Verify(r => r.AddAsync(It.IsAny<Batch>()), Times.Never);
    }

    [Theory]
    [InlineData(1, "", 0, "Dto.Decision")] // UT-DIS-027
    [InlineData(1, "AcceptActual", 2000, null)] // UT-DIS-028
    [InlineData(1, "AcceptActual", 2001, "Dto.Notes")] // UT-DIS-029
    [InlineData(0, "AcceptActual", 0, "ReportId")] // UT-DIS-036
    public async Task DecisionRequest_ValidatesIdDecisionAndNotes(
        int id,
        string decision,
        int length,
        string? field)
    {
        var command = new DecideQuantityDiscrepancyCommand(id, new()
        {
            Decision = decision,
            Notes = new string('N', length)
        });
        var validation = new DecideQuantityDiscrepancyCommandValidator().Validate(command);
        if (field != null)
        {
            validation.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(field);
            return;
        }
        validation.IsValid.Should().BeTrue();
        var result = await _handler.Handle(command, default);
        result.StatusCode.Should().Be(200);
        result.Data!.DecisionNotes.Should().Be(command.Dto.Notes);
    }
}
