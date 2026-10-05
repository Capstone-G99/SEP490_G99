using FluentAssertions;
using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

/// <summary>
/// Unit tests for <see cref="ReportReceivingDiscrepancyCommandHandler"/> — covers
/// UC-60 rules:
///   - Record must exist (404)
///   - Record must still be Draft; once inspected the line is immutable (409)
///   - The line must belong to the record in the route (404)
///   - Reporting marks the line Failed and stores the trimmed reason
/// </summary>
public sealed class ReportReceivingDiscrepancyCommandHandlerTests
{
    private readonly Mock<IReceivingRecordRepository> _receivingRecords = new(MockBehavior.Strict);
    private readonly Mock<IReceivingInstrumentRepository> _receivingInstruments = new(MockBehavior.Strict);
    private readonly ReportReceivingDiscrepancyCommandHandler _sut;

    public ReportReceivingDiscrepancyCommandHandlerTests()
    {
        _sut = new ReportReceivingDiscrepancyCommandHandler(
            _receivingRecords.Object, _receivingInstruments.Object);
    }

    private static ReceivingRecord BuildRecord(string status) => new()
    {
        ReceivingRecordId = 1,
        ReceivingCode = "RCV-20260307-0001",
        WarehouseId = 5,
        Status = status,
        Warehouse = new Warehouse { WarehouseId = 5, WarehouseName = "Main" }
    };

    private static ReceivingInstrument BuildLine(
        long id = 11,
        long recordId = 1,
        string inspectionResult = "Pending",
        string? discrepancyReason = null,
        string? notes = null) => new()
    {
        ReceivingInstrumentId = id,
        ReceivingRecordId = recordId,
        InstrumentTypeId = 2,
        ModelId = 3,
        SerialNumber = "SN-001",
        Condition = "New",
        PurchasePrice = 1000m,
        CurrentCostPrice = 1000m,
        InspectionResult = inspectionResult,
        DiscrepancyReason = discrepancyReason,
        Notes = notes
    };

    private static ReportReceivingDiscrepancyCommand Command(
        string reason = "  Hàng vỡ  ",
        string? notes = null) =>
        new(1, new ReportReceivingDiscrepancyDto
        {
            ReceivingInstrumentId = 11,
            DiscrepancyReason = reason,
            Notes = notes
        });

    [Fact]
    public async Task Handle_Returns404_WhenRecordDoesNotExist()
    {
        _receivingRecords
            .Setup(r => r.GetByIdWithDetailsAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync((ReceivingRecord?)null);

        var result = await _sut.Handle(Command(), CancellationToken.None);

        result.StatusCode.Should().Be(404);
        _receivingInstruments.Verify(
            r => r.UpdateAsync(It.IsAny<ReceivingInstrument>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Theory]
    [InlineData("Completed")]
    [InlineData("Discrepancy")]
    [InlineData("Cancelled")]
    public async Task Handle_Returns409_WhenRecordIsNoLongerDraft(string status)
    {
        _receivingRecords
            .Setup(r => r.GetByIdWithDetailsAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(BuildRecord(status));

        var result = await _sut.Handle(Command(), CancellationToken.None);

        result.StatusCode.Should().Be(409);
        _receivingInstruments.Verify(
            r => r.GetByIdAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()),
            Times.Never);
        _receivingInstruments.Verify(
            r => r.UpdateAsync(It.IsAny<ReceivingInstrument>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Fact]
    public async Task Handle_Returns404_WhenLineDoesNotExist()
    {
        _receivingRecords
            .Setup(r => r.GetByIdWithDetailsAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(BuildRecord("Draft"));
        _receivingInstruments
            .Setup(r => r.GetByIdAsync(11, It.IsAny<CancellationToken>()))
            .ReturnsAsync((ReceivingInstrument?)null);

        var result = await _sut.Handle(Command(), CancellationToken.None);

        result.StatusCode.Should().Be(404);
        _receivingInstruments.Verify(
            r => r.UpdateAsync(It.IsAny<ReceivingInstrument>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Fact]
    public async Task Handle_Returns404_WhenLineBelongsToAnotherRecord()
    {
        _receivingRecords
            .Setup(r => r.GetByIdWithDetailsAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(BuildRecord("Draft"));
        _receivingInstruments
            .Setup(r => r.GetByIdAsync(11, It.IsAny<CancellationToken>()))
            .ReturnsAsync(BuildLine(recordId: 999));

        var result = await _sut.Handle(Command(), CancellationToken.None);

        result.StatusCode.Should().Be(404);
        result.Error.Should().Contain("dòng");
        _receivingInstruments.Verify(
            r => r.UpdateAsync(It.IsAny<ReceivingInstrument>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Fact]
    public async Task Handle_MarksLineFailedAndTrimsReason_OnHappyPath()
    {
        var line = BuildLine();
        _receivingRecords
            .Setup(r => r.GetByIdWithDetailsAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(BuildRecord("Draft"));
        _receivingInstruments
            .Setup(r => r.GetByIdAsync(11, It.IsAny<CancellationToken>()))
            .ReturnsAsync(line);
        _receivingInstruments
            .Setup(r => r.UpdateAsync(line, It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);

        var result = await _sut.Handle(Command(), CancellationToken.None);

        result.StatusCode.Should().Be(200);
        result.IsSuccess.Should().BeTrue();
        line.InspectionResult.Should().Be("Failed");
        line.DiscrepancyReason.Should().Be("Hàng vỡ");
        _receivingInstruments.Verify(
            r => r.UpdateAsync(line, It.IsAny<CancellationToken>()), Times.Once);
        result.Data!.InspectionResult.Should().Be("Failed");
        result.Data.DiscrepancyReason.Should().Be("Hàng vỡ");
    }

    [Fact]
    public async Task Handle_AppendsNotes_WhenLineAlreadyHasSome()
    {
        var line = BuildLine(notes: "Original note");
        _receivingRecords
            .Setup(r => r.GetByIdWithDetailsAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(BuildRecord("Draft"));
        _receivingInstruments
            .Setup(r => r.GetByIdAsync(11, It.IsAny<CancellationToken>()))
            .ReturnsAsync(line);
        _receivingInstruments
            .Setup(r => r.UpdateAsync(line, It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);

        await _sut.Handle(Command(notes: "  Second note  "), CancellationToken.None);

        line.Notes.Should().Be("Original note | Second note");
    }

    [Fact]
    public async Task Handle_SetsNotes_WhenLineHasNoneYet()
    {
        var line = BuildLine();
        _receivingRecords
            .Setup(r => r.GetByIdWithDetailsAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(BuildRecord("Draft"));
        _receivingInstruments
            .Setup(r => r.GetByIdAsync(11, It.IsAny<CancellationToken>()))
            .ReturnsAsync(line);
        _receivingInstruments
            .Setup(r => r.UpdateAsync(line, It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);

        await _sut.Handle(Command(notes: "  Only note  "), CancellationToken.None);

        line.Notes.Should().Be("Only note");
    }

    [Fact]
    public async Task Handle_KeepsExistingNotes_WhenCallerOmitsThem()
    {
        var line = BuildLine(notes: "Original note");
        _receivingRecords
            .Setup(r => r.GetByIdWithDetailsAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(BuildRecord("Draft"));
        _receivingInstruments
            .Setup(r => r.GetByIdAsync(11, It.IsAny<CancellationToken>()))
            .ReturnsAsync(line);
        _receivingInstruments
            .Setup(r => r.UpdateAsync(line, It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);

        await _sut.Handle(Command(notes: null), CancellationToken.None);

        line.Notes.Should().Be("Original note");
    }
}
