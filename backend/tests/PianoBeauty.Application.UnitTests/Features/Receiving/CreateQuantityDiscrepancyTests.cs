using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

public class CreateQuantityDiscrepancyTests
{
    private readonly Mock<IReceivingRecordRepository> _records = new();
    private readonly Mock<IDiscrepancyReportRepository> _reports = new();
    private readonly Mock<ICurrentUserService> _user = new();
    private readonly CreateQuantityDiscrepancyCommandHandler _handler;
    private readonly ReceivingRecord _record = new()
    {
        ReceivingRecordId = 1,
        BatchId = 5,
        Status = "Draft",
        Batch = new Batch { BatchItems = [new BatchItem { BatchItemId = 11, Quantity = 5 }] },
        QuantityEntries = [new ReceivingQuantityEntry { BatchItemId = 11, Quantity = 2 }]
    };

    public CreateQuantityDiscrepancyTests()
    {
        _user.SetupGet(u => u.UserId).Returns(12L);
        _records.Setup(r => r.GetByIdWithDetailsAsync(1, default)).ReturnsAsync(_record);
        _reports.Setup(r => r.AddAsync(It.IsAny<DiscrepancyReport>(), default))
            .ReturnsAsync((DiscrepancyReport report, CancellationToken _) => report);
        _handler = new(_records.Object, _reports.Object, _user.Object);
    }

    [Theory]
    [InlineData("Draft", false)] // UT-DIS-001, UT-DIS-015
    [InlineData("Inspecting", false)] // UT-DIS-007
    [InlineData("Draft", true)] // UT-DIS-016
    public async Task Shortage_CreatesPendingReportAndUpdatesRecord(string status, bool outsidePo)
    {
        _record.Status = status;
        if (outsidePo)
            _record.QuantityEntries.Add(new ReceivingQuantityEntry { InstrumentName = "Other", Quantity = 1 });
        var result = await _handler.Handle(new(1, " Thiếu 3 cây "), default);
        result.StatusCode.Should().Be(201);
        result.Data!.Status.Should().Be("PendingManager");
        result.Data.Notes.Should().Be("Thiếu 3 cây");
        result.Data.QuantityComparisons.Should().Contain(c => c.BatchItemId == 11 && c.Difference == -3);
        if (outsidePo)
            result.Data.QuantityComparisons.Should().Contain(c => c.BatchItemId == null && c.Difference == 1);
        _record.Status.Should().Be("AwaitingManager");
        _records.Verify(r => r.UpdateAsync(_record, default), Times.Once);
        _reports.Verify(r => r.AddAsync(It.Is<DiscrepancyReport>(d => d.CreatedBy == 12 && d.ReceivingRecordId == 1 && d.BatchId == 5), default), Times.Once);
    }

    [Theory]
    [InlineData(false, 1, 5, "Draft", false, 2, 401)] // UT-DIS-002
    [InlineData(true, 9999, 5, "Draft", false, 2, 404)] // UT-DIS-003
    [InlineData(true, 1, null, "Draft", false, 2, 409)] // UT-DIS-004
    [InlineData(true, 1, 5, "Completed", false, 2, 409)] // UT-DIS-005
    [InlineData(true, 1, 5, "Discrepancy", false, 2, 409)] // UT-DIS-006
    [InlineData(true, 1, 5, "Draft", true, 2, 409)] // UT-DIS-008
    [InlineData(true, 1, 5, "Draft", false, 5, 400)] // UT-DIS-009
    [InlineData(true, 1, 5, "Draft", false, 10, 400)] // UT-DIS-010
    public async Task InvalidRequest_DoesNotPersistReport(
        bool loggedIn,
        long id,
        int? batchId,
        string status,
        bool pending,
        int received,
        int code)
    {
        if (!loggedIn)
            _user.SetupGet(u => u.UserId).Returns((long?)null);
        _record.Status = status;
        _record.BatchId = batchId;
        _record.QuantityEntries.Single().Quantity = received;
        if (pending)
            _reports.Setup(r => r.GetPendingByReceivingRecordIdAsync(1, default)).ReturnsAsync(new DiscrepancyReport { Status = "PendingManager" });
        var result = await _handler.Handle(new(id, "Thiếu 3 cây"), default);
        result.StatusCode.Should().Be(code);
        _record.Status.Should().Be(status);
        _records.Verify(r => r.UpdateAsync(It.IsAny<ReceivingRecord>(), default), Times.Never);
        _reports.Verify(r => r.AddAsync(It.IsAny<DiscrepancyReport>(), default), Times.Never);
    }

    [Theory]
    [InlineData(1, 2000, null)] // UT-DIS-011
    [InlineData(1, 2001, "Notes")] // UT-DIS-012
    [InlineData(1, 0, "Notes")] // UT-DIS-013
    [InlineData(0, 12, "ReceivingRecordId")] // UT-DIS-014
    public async Task ValidateIdAndNotes(long id, int length, string? field)
    {
        var command = new CreateQuantityDiscrepancyCommand(id, new string('N', length));
        var validation = new CreateQuantityDiscrepancyCommandValidator().Validate(command);
        if (field != null)
        {
            validation.Errors.Should().ContainSingle().Which.PropertyName.Should().Be(field);
            return;
        }
        validation.IsValid.Should().BeTrue();
        var result = await _handler.Handle(command, default);
        result.StatusCode.Should().Be(201);
        result.Data!.Notes.Should().Be(command.Notes);
    }
}
