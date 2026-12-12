using FluentAssertions;
using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

/// <summary>
/// Unit tests for <see cref="InspectReceivingRecordCommandHandler"/> — covers
/// UC-59 rules and the AGENT.md §4 append-only materialisation contract:
///   - Caller must be authenticated and be an active inspector (401 / 404)
///   - Record must exist (404) and still be Draft (409)
///   - Every line needs a verdict, otherwise the record is not ready (400)
///   - A passing line that was already materialised is rejected (409, double-inspect guard)
///   - A passing line whose serial already exists in inventory is rejected (409)
///   - On success: one Instrument + one Receipt transaction per passing line,
///     the record status resolves to Completed or Discrepancy, and the whole
///     operation is delegated to IUnitOfWork.ExecuteInTransactionAsync
///   - On failure: the exception propagates; UnitOfWork owns the rollback
/// </summary>
public sealed class InspectReceivingRecordCommandTests
{
    private const long InspectorId = 7;

    private readonly Mock<IUnitOfWork> _uow = new(MockBehavior.Loose);
    private readonly Mock<IReceivingRecordRepository> _receivingRecords = new(MockBehavior.Loose);
    private readonly Mock<IReceivingInstrumentRepository> _receivingInstruments = new(MockBehavior.Loose);
    private readonly Mock<IReceivingInspectionRepository> _receivingInspections = new(MockBehavior.Loose);
    private readonly Mock<IInstrumentRepository> _instruments = new(MockBehavior.Loose);
    private readonly Mock<IInventoryTransactionRepository> _inventoryTransactions = new(MockBehavior.Loose);
    private readonly Mock<ICurrentUserService> _currentUser = new(MockBehavior.Loose);
    private readonly InspectReceivingRecordCommandHandler _sut;

    private long _nextInstrumentId = 100;
    private long _nextInventoryTransactionId = 500;

    public InspectReceivingRecordCommandTests()
    {
        _uow.Setup(u => u.ReceivingRecords).Returns(_receivingRecords.Object);
        _uow.Setup(u => u.ReceivingInstruments).Returns(_receivingInstruments.Object);
        _uow.Setup(u => u.ReceivingInspections).Returns(_receivingInspections.Object);
        _uow.Setup(u => u.Instruments).Returns(_instruments.Object);
        _uow.Setup(u => u.InventoryTransactions).Returns(_inventoryTransactions.Object);
        var batches = new Mock<IBatchRepository>();
        batches.Setup(b => b.GetByParentBatchIdAsync(It.IsAny<long>())).ReturnsAsync(Array.Empty<Batch>());
        batches.Setup(b => b.UpdateAsync(It.IsAny<Batch>())).Returns(Task.CompletedTask);
        _uow.Setup(u => u.Batches).Returns(batches.Object);
        _currentUser.Setup(c => c.IsAuthenticated).Returns(true);
        _currentUser.Setup(c => c.UserId).Returns(InspectorId);

        _instruments
            .Setup(i => i.AddAsync(It.IsAny<Instrument>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((Instrument inst, CancellationToken _) =>
            {
                inst.InstrumentId = _nextInstrumentId++;
                return inst;
            });
        _inventoryTransactions
            .Setup(t => t.AddAsync(It.IsAny<InventoryTransaction>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((InventoryTransaction tx, CancellationToken _) =>
            {
                tx.InventoryTransactionId = _nextInventoryTransactionId++;
                return tx;
            });
        _receivingInspections
            .Setup(i => i.AddAsync(It.IsAny<ReceivingInspection>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((ReceivingInspection insp, CancellationToken _) =>
            {
                insp.ReceivingInspectionId = 900;
                return insp;
            });
        _receivingInstruments
            .Setup(i => i.UpdateAsync(It.IsAny<ReceivingInstrument>(), It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);
        _receivingRecords
            .Setup(r => r.UpdateAsync(It.IsAny<ReceivingRecord>(), It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);
        _uow.Setup(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync(1);
        // Run the delegate the handler hands over, so the assertions about the
        // materialisation still exercise the real code path.
        _uow.Setup(u => u.ExecuteInTransactionAsync(
                It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()))
            .Returns((Func<CancellationToken, Task> operation, CancellationToken _) => operation(_));

        _instruments
            .Setup(i => i.CountForDateAsync(It.IsAny<DateOnly>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(0);

        _sut = new InspectReceivingRecordCommandHandler(_uow.Object, _currentUser.Object);
    }

    private static ReceivingRecord BuildRecord(string status = "Draft", params ReceivingInstrument[] lines) =>
        new()
        {
            ReceivingRecordId = 1,
            ReceivingCode = "RCV-20260307-0001",
            BatchId = 8,
            Batch = new Batch { BatchId = 8, BatchItems = [new BatchItem { BatchItemId = 1, ModelId = 3, InstrumentTypeId = 2,
                Condition = "New", Quantity = 2, ProposedPurchasePrice = 1000m }] },
            Status = status,
            ReceivedDate = new DateTime(2026, 3, 7, 0, 0, 0, DateTimeKind.Utc),
            CreatedBy = 1,
            CreatedByUser = new User { UserId = 1, Username = "creator" },
            Instruments = new List<ReceivingInstrument>(lines)
        };

    private static ReceivingInstrument BuildLine(
        long id,
        string serialNumber,
        string inspectionResult = "Pending",
        long? materialisedId = null) => new()
    {
        ReceivingInstrumentId = id,
        ReceivingRecordId = 1,
        InstrumentTypeId = 2,
        ModelId = 3,
        SerialNumber = serialNumber,
        Condition = "New",
        PurchasePrice = 1000m,
        CurrentCostPrice = 900m,
        InspectionResult = inspectionResult,
        MaterialisedInstrumentId = materialisedId
    };

    private static InspectReceivingRecordCommand Command(
        params (long Id, string Result, string? Reason)[] lineResults) =>
        new(1, new InspectReceivingRecordDto
        {
            Result = "Passed",
            LineResults = lineResults
                .Select(r => new ReceivingLineInspectionItemDto
                {
                    ReceivingInstrumentId = r.Id,
                    Result = r.Result,
                    DiscrepancyReason = r.Reason
                })
                .ToList()
        });

    private void SetupInspectorExists(bool exists = true) =>
        _receivingInspections
            .Setup(i => i.UserExistsAsync(InspectorId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(exists);

    private void SetupRecord(ReceivingRecord record) =>
        _receivingRecords
            .Setup(r => r.GetByIdWithDetailsAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(record);

    [Fact]
    public async Task Handle_SeparatesSurplusAtZeroPrice()
    {
        SetupInspectorExists();
        var record = BuildRecord("Draft", BuildLine(11, "PAID"), BuildLine(12, "SURPLUS"));
        record.Batch!.BatchItems.Single().Quantity = 1;
        SetupRecord(record);
        var created = new List<Instrument>();
        _instruments.Setup(i => i.AddAsync(It.IsAny<Instrument>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((Instrument instrument, CancellationToken _) => { instrument.InstrumentId = _nextInstrumentId++; created.Add(instrument); return instrument; });
        var result = await _sut.Handle(Command((11, "Passed", null), (12, "Passed", null)), default);
        result.IsSuccess.Should().BeTrue();
        created[0].PurchasePrice.Should().Be(1000); created[0].IsSurplus.Should().BeFalse();
        created[1].PurchasePrice.Should().Be(0); created[1].CurrentCostPrice.Should().Be(0); created[1].IsSurplus.Should().BeTrue();
    }

    [Fact]
    public async Task Handle_Returns401_WhenCallerIsNotAuthenticated()
    {
        _currentUser.Setup(c => c.IsAuthenticated).Returns(false);
        _currentUser.Setup(c => c.UserId).Returns((long?)null);

        var result = await _sut.Handle(
            Command((11, "Passed", null)), CancellationToken.None);

        result.StatusCode.Should().Be(401);
        _uow.Verify(u => u.ExecuteInTransactionAsync(
            It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
        _instruments.Verify(
            i => i.AddAsync(It.IsAny<Instrument>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Fact]
    public async Task Handle_Returns404_WhenInspectorIsNotActive()
    {
        SetupInspectorExists(exists: false);

        var result = await _sut.Handle(
            Command((11, "Passed", null)), CancellationToken.None);

        result.StatusCode.Should().Be(404);
        _uow.Verify(u => u.ExecuteInTransactionAsync(
            It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_Returns404_WhenRecordDoesNotExist()
    {
        SetupInspectorExists();
        SetupRecord(null!);

        var result = await _sut.Handle(
            Command((11, "Passed", null)), CancellationToken.None);

        result.StatusCode.Should().Be(404);
        _uow.Verify(u => u.ExecuteInTransactionAsync(
            It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Theory]
    [InlineData("Completed")]
    [InlineData("Discrepancy")]
    [InlineData("Cancelled")]
    public async Task Handle_Returns409_WhenRecordIsNoLongerDraft(string status)
    {
        SetupInspectorExists();
        SetupRecord(BuildRecord(status, BuildLine(11, "SN-1")));

        var result = await _sut.Handle(
            Command((11, "Passed", null)), CancellationToken.None);

        result.StatusCode.Should().Be(409);
        _uow.Verify(u => u.ExecuteInTransactionAsync(
            It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_Returns400_WhenRecordHasNoLines()
    {
        SetupInspectorExists();
        SetupRecord(BuildRecord("Draft"));

        var result = await _sut.Handle(
            Command((11, "Passed", null)), CancellationToken.None);

        result.StatusCode.Should().Be(400);
        _uow.Verify(u => u.ExecuteInTransactionAsync(
            It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_Returns400_WhenNoVerdictsAreSupplied()
    {
        SetupInspectorExists();
        SetupRecord(BuildRecord("Draft", BuildLine(11, "SN-1")));

        var result = await _sut.Handle(Command(), CancellationToken.None);

        result.StatusCode.Should().Be(400);
        _uow.Verify(u => u.ExecuteInTransactionAsync(
            It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_Returns400_WhenAVerdictIsNeitherPassedNorFailed()
    {
        SetupInspectorExists();
        SetupRecord(BuildRecord("Draft", BuildLine(11, "SN-1")));

        var result = await _sut.Handle(
            Command((11, "Pending", null)), CancellationToken.None);

        result.StatusCode.Should().Be(400);
        _uow.Verify(u => u.ExecuteInTransactionAsync(
            It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_Returns404_WhenAVerdictTargetsAForeignLine()
    {
        SetupInspectorExists();
        SetupRecord(BuildRecord("Draft", BuildLine(11, "SN-1")));

        var result = await _sut.Handle(
            Command((999, "Passed", null)), CancellationToken.None);

        result.StatusCode.Should().Be(404);
        _uow.Verify(u => u.ExecuteInTransactionAsync(
            It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_Returns400_WhenSomeLinesHaveNoVerdict()
    {
        SetupInspectorExists();
        SetupRecord(BuildRecord("Draft", BuildLine(11, "SN-1"), BuildLine(12, "SN-2")));

        var result = await _sut.Handle(
            Command((11, "Passed", null)), CancellationToken.None);

        result.StatusCode.Should().Be(400);
        result.Error.Should().Contain("verdict");
        _uow.Verify(u => u.ExecuteInTransactionAsync(
            It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_Returns409_WhenAPassingLineWasAlreadyMaterialised()
    {
        SetupInspectorExists();
        SetupRecord(BuildRecord("Draft", BuildLine(11, "SN-1", materialisedId: 77)));

        var result = await _sut.Handle(
            Command((11, "Passed", null)), CancellationToken.None);

        result.StatusCode.Should().Be(409);
        _uow.Verify(u => u.ExecuteInTransactionAsync(
            It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
        _instruments.Verify(
            i => i.AddAsync(It.IsAny<Instrument>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Fact]
    public async Task Handle_Returns409_WhenAPassingSerialAlreadyExistsInInventory()
    {
        SetupInspectorExists();
        SetupRecord(BuildRecord("Draft", BuildLine(11, "SN-1")));
        _instruments
            .Setup(i => i.ExistsBySerialNumberAsync("SN-1", null, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        var result = await _sut.Handle(
            Command((11, "Passed", null)), CancellationToken.None);

        result.StatusCode.Should().Be(409);
        result.Error.Should().Contain("SN-1");
        _uow.Verify(u => u.ExecuteInTransactionAsync(
            It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_MaterialisesEveryPassingLine_AndCompletesTheRecord()
    {
        SetupInspectorExists();
        var line1 = BuildLine(11, "SN-1");
        var line2 = BuildLine(12, "SN-2");
        var record = BuildRecord("Draft", line1, line2);
        SetupRecord(record);
        _instruments
            .Setup(i => i.CountForDateAsync(It.IsAny<DateOnly>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(4);

        var createdInstruments = new List<Instrument>();
        _instruments
            .Setup(i => i.AddAsync(It.IsAny<Instrument>(), It.IsAny<CancellationToken>()))
            .Callback<Instrument, CancellationToken>((inst, _) => createdInstruments.Add(inst))
            .ReturnsAsync((Instrument inst, CancellationToken _) =>
            {
                inst.InstrumentId = _nextInstrumentId++;
                return inst;
            });

        var createdTransactions = new List<InventoryTransaction>();
        _inventoryTransactions
            .Setup(t => t.AddAsync(It.IsAny<InventoryTransaction>(), It.IsAny<CancellationToken>()))
            .Callback<InventoryTransaction, CancellationToken>((tx, _) => createdTransactions.Add(tx))
            .ReturnsAsync((InventoryTransaction tx, CancellationToken _) =>
            {
                tx.InventoryTransactionId = _nextInventoryTransactionId++;
                return tx;
            });

        var result = await _sut.Handle(
            Command((11, "Passed", null), (12, "Passed", null)), CancellationToken.None);

        result.StatusCode.Should().Be(200);
        result.IsSuccess.Should().BeTrue();

        // Transaction boundaries.
        _uow.Verify(u => u.ExecuteInTransactionAsync(
            It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Once);
        _uow.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Once);

        // One Instrument per passing line, numbered sequentially from the daily count.
        createdInstruments.Should().HaveCount(2);
        createdInstruments[0].InventoryNumber.Should().Be($"INS-{DateTime.UtcNow:yyyyMMdd}-0005");
        createdInstruments[1].InventoryNumber.Should().Be($"INS-{DateTime.UtcNow:yyyyMMdd}-0006");
        createdInstruments.Should().OnlyContain(i => i.Status == "Available");
        createdInstruments[0].SerialNumber.Should().Be("SN-1");
        createdInstruments[1].SerialNumber.Should().Be("SN-2");
        createdInstruments[0].PurchasePrice.Should().Be(1000m);
        createdInstruments[0].CurrentCostPrice.Should().Be(1000m);

        // One append-only Receipt transaction per materialised instrument.
        createdTransactions.Should().HaveCount(2);
        createdTransactions.Should().OnlyContain(t => t.TransactionType == "Receipt");
        createdTransactions.Should().OnlyContain(t => t.ReferenceType == "ReceivingRecord");
        createdTransactions.Should().OnlyContain(t => t.ReferenceId == 1);
        createdTransactions.Should().OnlyContain(t => t.PerformedBy == InspectorId);
        createdTransactions[0].InstrumentId.Should().Be(createdInstruments[0].InstrumentId);
        createdTransactions[1].InstrumentId.Should().Be(createdInstruments[1].InstrumentId);

        // Lines are linked back to the materialised instruments and marked passed.
        line1.MaterialisedInstrumentId.Should().Be(createdInstruments[0].InstrumentId);
        line2.MaterialisedInstrumentId.Should().Be(createdInstruments[1].InstrumentId);
        line1.InspectionResult.Should().Be("Passed");
        line2.InspectionResult.Should().Be("Passed");

        // Status resolution: all lines passed -> Completed.
        record.Status.Should().Be("Completed");
        result.Data!.Status.Should().Be("Completed");
        result.Data.Instruments.Should().OnlyContain(i => i.InspectionResult == "Passed");
        result.Data.LatestInspection!.Result.Should().Be("Passed");
        result.Data.LatestInspection.InspectorId.Should().Be(InspectorId);
        result.Data.LatestInspection.DiscrepancySummary.Should().BeNull();
    }

    [Fact]
    public async Task Handle_MaterialisesOnlyPassingLines_AndMarksTheRecordAsDiscrepancy()
    {
        SetupInspectorExists();
        var passed = BuildLine(11, "SN-1");
        var failed = BuildLine(12, "SN-2");
        var record = BuildRecord("Draft", passed, failed);
        SetupRecord(record);

        var result = await _sut.Handle(
            new InspectReceivingRecordCommand(1, new InspectReceivingRecordDto
            {
                Result = "Failed",
                Notes = "  Scratch on the body  ",
                LineResults = new List<ReceivingLineInspectionItemDto>
                {
                    new() { ReceivingInstrumentId = 11, Result = "Passed" },
                    new()
                    {
                        ReceivingInstrumentId = 12,
                        Result = "Failed",
                        DiscrepancyReason = "  Vỡ kính  "
                    }
                }
            }),
            CancellationToken.None);

        result.StatusCode.Should().Be(200);

        // Only the passing line is materialised.
        _instruments.Verify(
            i => i.AddAsync(It.IsAny<Instrument>(), It.IsAny<CancellationToken>()),
            Times.Once);
        _inventoryTransactions.Verify(
            t => t.AddAsync(It.IsAny<InventoryTransaction>(), It.IsAny<CancellationToken>()),
            Times.Once);

        passed.MaterialisedInstrumentId.Should().NotBeNull();
        passed.InspectionResult.Should().Be("Passed");
        failed.MaterialisedInstrumentId.Should().BeNull();
        failed.InspectionResult.Should().Be("Failed");
        failed.DiscrepancyReason.Should().Be("Vỡ kính");

        // Status resolution: at least one failure -> Discrepancy.
        record.Status.Should().Be("Discrepancy");
        result.Data!.Status.Should().Be("Discrepancy");
        result.Data.LatestInspection!.Result.Should().Be("Discrepancy");
        result.Data.LatestInspection.Notes.Should().Be("Scratch on the body");
        // No summary was supplied, so one is derived from the failed lines.
        result.Data.LatestInspection.DiscrepancySummary.Should().Contain("Vỡ kính");
    }

    [Fact]
    public async Task Handle_DefaultsDiscrepancyReason_WhenFailedLineHasNone()
    {
        SetupInspectorExists();
        var failed = BuildLine(12, "SN-2");
        var record = BuildRecord("Draft", failed);
        SetupRecord(record);

        await _sut.Handle(Command((12, "Failed", null)), CancellationToken.None);

        failed.DiscrepancyReason.Should().Be("Không đạt kiểm tra");
        record.Status.Should().Be("Discrepancy");
    }

    [Fact]
    public async Task Handle_AcceptsVerdictsCaseInsensitively()
    {
        SetupInspectorExists();
        var line = BuildLine(11, "SN-1");
        var record = BuildRecord("Draft", line);
        SetupRecord(record);

        var result = await _sut.Handle(Command((11, "pAsSeD", null)), CancellationToken.None);

        result.StatusCode.Should().Be(200);
        line.InspectionResult.Should().Be("Passed");
        record.Status.Should().Be("Completed");
    }

    [Fact]
    public async Task Handle_RollsBackAndRethrows_WhenMaterialisationFails()
    {
        SetupInspectorExists();
        SetupRecord(BuildRecord("Draft", BuildLine(11, "SN-1")));
        _instruments
            .Setup(i => i.CountForDateAsync(It.IsAny<DateOnly>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(0);
        _instruments
            .Setup(i => i.AddAsync(It.IsAny<Instrument>(), It.IsAny<CancellationToken>()))
            .ThrowsAsync(new InvalidOperationException("inventory number collision"));

        var act = () => _sut.Handle(Command((11, "Passed", null)), CancellationToken.None);

        await act.Should().ThrowAsync<InvalidOperationException>()
            .WithMessage("inventory number collision");

        _uow.Verify(u => u.ExecuteInTransactionAsync(
            It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Once);
        _uow.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_PropagatesFailure_WhenSavingChangesFails()
    {
        SetupInspectorExists();
        SetupRecord(BuildRecord("Draft", BuildLine(11, "SN-1")));
        _uow.Setup(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()))
            .ThrowsAsync(new TimeoutException("commit timed out"));

        var act = () => _sut.Handle(Command((11, "Passed", null)), CancellationToken.None);

        // The handler no longer owns the rollback: UnitOfWork.ExecuteInTransactionAsync
        // rolls back and rethrows, so the original failure reaches the API layer
        // and GlobalExceptionMiddleware maps it to 500.
        await act.Should().ThrowAsync<TimeoutException>();

        _uow.Verify(u => u.ExecuteInTransactionAsync(
            It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_DoesNotStartATransaction_WhenTheRecordFailsValidation()
    {
        // A rejected request must never reach the database, so no transaction is
        // opened and nothing is written.
        SetupInspectorExists();
        SetupRecord(BuildRecord("Completed", BuildLine(11, "SN-1")));

        var result = await _sut.Handle(Command((11, "Passed", null)), CancellationToken.None);

        result.StatusCode.Should().Be(409);
        _uow.Verify(u => u.ExecuteInTransactionAsync(
            It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
        _uow.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Never);
        _instruments.Verify(
            i => i.AddAsync(It.IsAny<Instrument>(), It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Fact]
    public async Task Handle_UsedInstrument_Unrepairable_MaterialisesAsUnrepairableAndPendingDisposal()
    {
        SetupInspectorExists();
        var line = BuildLine(11, "SN-UNREPAIRABLE");
        line.Condition = "Used";
        line.IsRepairable = false;

        var record = BuildRecord("Draft", line);
        record.Batch!.BatchItems.Single().Condition = "Used";
        SetupRecord(record);

        Instrument? created = null;
        _instruments
            .Setup(i => i.AddAsync(It.IsAny<Instrument>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((Instrument inst, CancellationToken _) =>
            {
                inst.InstrumentId = _nextInstrumentId++;
                created = inst;
                return inst;
            });

        var result = await _sut.Handle(Command((11, "Passed", null)), CancellationToken.None);

        result.StatusCode.Should().Be(200);
        created.Should().NotBeNull();
        created!.Condition.Should().Be("Unrepairable");
        created.Status.Should().Be("PendingDisposal");
        created.IsUnrepairableReported.Should().BeTrue();
    }

    [Fact]
    public async Task Handle_UsedInstrument_Repairable_MaterialisesAsUsedAndOutForRepair()
    {
        SetupInspectorExists();
        var line = BuildLine(11, "SN-REPAIRABLE");
        line.Condition = "Used";
        line.IsRepairable = true;

        var record = BuildRecord("Draft", line);
        record.Batch!.BatchItems.Single().Condition = "Used";
        SetupRecord(record);

        Instrument? created = null;
        _instruments
            .Setup(i => i.AddAsync(It.IsAny<Instrument>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((Instrument inst, CancellationToken _) =>
            {
                inst.InstrumentId = _nextInstrumentId++;
                created = inst;
                return inst;
            });

        var result = await _sut.Handle(Command((11, "Passed", null)), CancellationToken.None);

        result.StatusCode.Should().Be(200);
        created.Should().NotBeNull();
        created!.Condition.Should().Be("Used");
        created.Status.Should().Be("Out-for-repair");
        created.IsUnrepairableReported.Should().BeFalse();
    }

    // ---------------------------------------------------------------------
    // UC-58A — chế độ "Chờ xếp kho" (SkipMaterialisation)
    // ---------------------------------------------------------------------

    private static InspectReceivingRecordCommand DeferredCommand(
        params (long Id, string Result, string? Reason)[] lineResults) =>
        new(1, new InspectReceivingRecordDto
        {
            Result = "Passed",
            SkipMaterialisation = true,
            LineResults = lineResults
                .Select(r => new ReceivingLineInspectionItemDto
                {
                    ReceivingInstrumentId = r.Id,
                    Result = r.Result,
                    DiscrepancyReason = r.Reason
                })
                .ToList()
        });

    [Fact]
    public async Task Handle_SkipsMaterialisation_AndMovesRecordToPendingPlacement()
    {
        SetupInspectorExists();
        var line1 = BuildLine(11, "SN-1");
        var line2 = BuildLine(12, "SN-2");
        var record = BuildRecord("Draft", line1, line2);
        SetupRecord(record);

        var result = await _sut.Handle(
            DeferredCommand((11, "Passed", null), (12, "Passed", null)), CancellationToken.None);

        result.StatusCode.Should().Be(200);
        result.IsSuccess.Should().BeTrue();

        // Đàn CHƯA được ghi vào kho.
        _instruments.Verify(
            i => i.AddAsync(It.IsAny<Instrument>(), It.IsAny<CancellationToken>()),
            Times.Never);
        _inventoryTransactions.Verify(
            t => t.AddAsync(It.IsAny<InventoryTransaction>(), It.IsAny<CancellationToken>()),
            Times.Never);
        line1.MaterialisedInstrumentId.Should().BeNull();
        line2.MaterialisedInstrumentId.Should().BeNull();

        // Dòng vẫn được đánh dấu đã đạt kiểm tra.
        line1.InspectionResult.Should().Be("Passed");
        line2.InspectionResult.Should().Be("Passed");

        // Phiếu chuyển sang "Chờ xếp kho", KHÔNG hoàn thành.
        record.Status.Should().Be(ReceivingRecordStatus.PendingPlacement);
        result.Data!.Status.Should().Be(ReceivingRecordStatus.PendingPlacement);
        result.Data.LatestInspection!.Result.Should().Be("Passed");
    }

    [Fact]
    public async Task Handle_SkipsMaterialisation_AndMarksDiscrepancy_WhenALineFails()
    {
        SetupInspectorExists();
        var passed = BuildLine(11, "SN-1");
        var failed = BuildLine(12, "SN-2");
        var record = BuildRecord("Draft", passed, failed);
        SetupRecord(record);

        var result = await _sut.Handle(
            DeferredCommand((11, "Passed", null), (12, "Failed", "Vỡ kính")), CancellationToken.None);

        result.StatusCode.Should().Be(200);
        _instruments.Verify(
            i => i.AddAsync(It.IsAny<Instrument>(), It.IsAny<CancellationToken>()),
            Times.Never);
        failed.InspectionResult.Should().Be("Failed");
        failed.DiscrepancyReason.Should().Be("Vỡ kính");
        record.Status.Should().Be(ReceivingRecordStatus.Discrepancy);
    }

    [Fact]
    public async Task Handle_DoesNotCloseThePoBatch_WhenMaterialisationIsSkipped()
    {
        SetupInspectorExists();
        var record = BuildRecord("Draft", BuildLine(11, "SN-1"));
        SetupRecord(record);

        await _sut.Handle(DeferredCommand((11, "Passed", null)), CancellationToken.None);

        // PO batch chưa được đóng: chờ đàn vào kho + Owner xác nhận nhập kho.
        _uow.Verify(u => u.Batches.GetByIdAsync(It.IsAny<long>()), Times.Never);
    }

    [Theory]
    [InlineData("Inspecting", 0, "-0001")] // UT-INSP-007, UT-INSP-036
    [InlineData("AwaitingManager", 999, "-1000")] // UT-INSP-008, UT-INSP-037
    public async Task SinglePassingLine_CreatesOneReceiptWithNextDailyNumber(string status, int dailyCount, string suffix)
    {
        SetupInspectorExists();
        var line = BuildLine(11, null!); // UT-INSP-031
        SetupRecord(BuildRecord(status, line));
        _instruments.Setup(r => r.CountForDateAsync(It.IsAny<DateOnly>(), default)).ReturnsAsync(dailyCount);
        var result = await _sut.Handle(Command((11, "Passed", null)), default);
        result.StatusCode.Should().Be(200);
        _instruments.Verify(r => r.AddAsync(It.Is<Instrument>(i => i.InventoryNumber.EndsWith(suffix)
            && i.SerialNumber == null && i.Status == "Available"), default), Times.Once);
        _instruments.Verify(r => r.ExistsBySerialNumberAsync(It.IsAny<string>(), null, default), Times.Never);
        _inventoryTransactions.Verify(r => r.AddAsync(It.Is<InventoryTransaction>(t =>
            t.TransactionType == "Receipt" && t.ReferenceId == 1 && t.InstrumentId == line.MaterialisedInstrumentId), default), Times.Once);
    }

    [Theory]
    [InlineData("inactive")] // UT-INSP-033
    [InlineData("spare part")] // UT-INSP-034
    [InlineData("occupied")] // UT-INSP-035, UT-REC-079
    [InlineData("duplicate")] // UT-INSP-032, UT-REC-078
    public async Task InvalidPlacement_BlocksInspectionBeforeCreatingStock(string scenario)
    {
        SetupInspectorExists();
        var first = BuildLine(11, "SN-1");
        first.LocationId = 5;
        var second = BuildLine(12, "SN-2");
        second.LocationId = scenario == "duplicate" ? 5 : null;
        SetupRecord(BuildRecord("Draft", first, second));
        var locations = new Mock<IWarehouseLocationRepository>();
        locations.Setup(r => r.GetByStatusAsync(true)).ReturnsAsync(scenario == "inactive" ? [] :
            [new WarehouseLocation { LocationId = 5, IsActive = true, LocationType = scenario == "spare part" ? "SPARE_PART" : "INSTRUMENT" }]);
        _uow.SetupGet(u => u.WarehouseLocations).Returns(locations.Object);
        _instruments.Setup(r => r.GetOccupiedLocationIdsAsync(It.IsAny<IEnumerable<long>>(), null, default))
            .ReturnsAsync(scenario == "occupied" ? new HashSet<long> { 5 } : new HashSet<long>());
        var result = await _sut.Handle(Command((11, "Passed", null), (12, "Passed", null)), default);
        result.StatusCode.Should().Be(409);
        _instruments.Verify(r => r.AddAsync(It.IsAny<Instrument>(), default), Times.Never);
        _inventoryTransactions.Verify(r => r.AddAsync(It.IsAny<InventoryTransaction>(), default), Times.Never);
    }

    [Theory]
    [InlineData(null, "#11:Vỡ kính; #12:Nứt")] // UT-INSP-017, UT-INSP-019, UT-INSP-021
    [InlineData("Hàng hỏng khi nhận", "Hàng hỏng khi nhận")] // UT-INSP-020
    public async Task AllFailedLines_RecordTrimmedReasonsAndSummaryWithoutCreatingStock(string? summary, string expected)
    {
        SetupInspectorExists();
        var first = BuildLine(11, "SN-11");
        var second = BuildLine(12, "SN-12");
        SetupRecord(BuildRecord("Draft", first, second));
        var command = Command((11, "Failed", " Vỡ kính "), (12, "Failed", "Nứt"));
        command.Dto.Result = "Failed";
        command.Dto.DiscrepancySummary = summary;
        var result = await _sut.Handle(command, default);
        result.StatusCode.Should().Be(200);
        result.Data!.Status.Should().Be("Discrepancy");
        first.DiscrepancyReason.Should().Be("Vỡ kính");
        _receivingInspections.Verify(r => r.AddAsync(It.Is<ReceivingInspection>(i => i.DiscrepancySummary == expected), default), Times.Once);
        _instruments.Verify(r => r.AddAsync(It.IsAny<Instrument>(), default), Times.Never);
    }
}
