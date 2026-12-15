using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using FluentAssertions;
using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

/// <summary>
/// Unit tests for <see cref="CompleteWarehousePlacementTaskCommandHandler"/> — the
/// UC-58A task lifecycle rule <c>InProgress</c> → <c>Completed</c>:
///   - Only the assigned Warehouse Staff member may complete the task (401 / 403)
///   - The task must exist (404)
///   - Completing is refused while any placement item is still pending (409)
///   - Completing an already completed task is idempotent
///   - Completing the task is the moment the instruments physically enter the
///     warehouse: every not-yet-materialised line becomes an <c>Instrument</c>
///     plus an append-only <c>InventoryTransaction(Receipt)</c>, and the receiving
///     record moves to <c>AwaitingWarehouseConfirmation</c> so the Business Owner
///     can confirm the receipt.
/// </summary>
public sealed class CompleteWarehousePlacementTaskCommandHandlerTests
{
    private const long StaffId = 2;
    private const long OwnerId = 1;

    private readonly Mock<IUnitOfWork> _uow = new(MockBehavior.Loose);
    private readonly Mock<IWarehousePlacementTaskRepository> _tasks = new(MockBehavior.Loose);
    private readonly Mock<IWarehouseLocationRepository> _locations = new(MockBehavior.Loose);
    private readonly Mock<IReceivingRecordRepository> _receivingRecords = new(MockBehavior.Loose);
    private readonly Mock<IReceivingInstrumentRepository> _receivingInstruments = new(MockBehavior.Loose);
    private readonly Mock<IInstrumentRepository> _instruments = new(MockBehavior.Loose);
    private readonly Mock<IInventoryTransactionRepository> _transactions = new(MockBehavior.Loose);
    private readonly Mock<ISparePartRepository> _spareParts = new(MockBehavior.Loose);
    private readonly Mock<ICurrentUserService> _currentUser = new(MockBehavior.Loose);

    private readonly CompleteWarehousePlacementTaskCommandHandler _sut;

    public CompleteWarehousePlacementTaskCommandHandlerTests()
    {
        _uow.Setup(u => u.WarehousePlacementTasks).Returns(_tasks.Object);
        _uow.Setup(u => u.WarehouseLocations).Returns(_locations.Object);
        _uow.Setup(u => u.ReceivingRecords).Returns(_receivingRecords.Object);
        _uow.Setup(u => u.ReceivingInstruments).Returns(_receivingInstruments.Object);
        _uow.Setup(u => u.Instruments).Returns(_instruments.Object);
        _uow.Setup(u => u.InventoryTransactions).Returns(_transactions.Object);
        _uow.Setup(u => u.SpareParts).Returns(_spareParts.Object);

        // The MySQL provider runs with EnableRetryOnFailure, so every write must
        // happen inside IUnitOfWork.ExecuteInTransactionAsync. Loose mocks would
        // otherwise swallow the delegate and the materialisation would never run.
        _uow.Setup(u => u.ExecuteInTransactionAsync(
                It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()))
            .Returns((Func<CancellationToken, Task> op, CancellationToken ct) => op(ct));

        _currentUser.Setup(c => c.IsAuthenticated).Returns(true);
        _currentUser.Setup(c => c.UserId).Returns(StaffId);

        _tasks.Setup(t => t.UpdateAsync(It.IsAny<WarehousePlacementTask>(), It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);
        _tasks.Setup(t => t.GetByIdAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((long id, CancellationToken _) => null);

        _instruments.Setup(i => i.CountForDateAsync(It.IsAny<DateOnly>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(0);
        _instruments.Setup(i => i.GetAllAsync()).ReturnsAsync(Array.Empty<Instrument>());
        _instruments.Setup(i => i.AddAsync(It.IsAny<Instrument>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((Instrument entity, CancellationToken _) =>
            {
                entity.InstrumentId = 9001;
                return entity;
            });
        _transactions.Setup(t => t.AddAsync(It.IsAny<InventoryTransaction>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((InventoryTransaction entity, CancellationToken _) => entity);
        _receivingInstruments.Setup(r => r.UpdateAsync(
                It.IsAny<ReceivingInstrument>(), It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);
        _receivingRecords.Setup(r => r.UpdateAsync(
                It.IsAny<ReceivingRecord>(), It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);

        _sut = new CompleteWarehousePlacementTaskCommandHandler(_uow.Object, _currentUser.Object);
    }

    private static WarehousePlacementTaskItem BuildItem(string status, long instrumentId = 301) => new()
    {
        WarehousePlacementTaskItemId = 101,
        WarehousePlacementTaskId = 42,
        ReceivingInstrumentId = instrumentId,
        TargetLocationId = 88,
        Status = status,
        CreatedAt = DateTime.UtcNow,
        UpdatedAt = DateTime.UtcNow
    };

    private static WarehousePlacementTask BuildTask(
        string status = "InProgress",
        long assignedToUserId = StaffId,
        params WarehousePlacementTaskItem[] items) => new()
    {
        WarehousePlacementTaskId = 42,
        TaskCode = "WPT-20261104-0001",
        ReceivingRecordId = 1,
        AssignedToUserId = assignedToUserId,
        CreatedByUserId = OwnerId,
        Status = status,
        CreatedAt = DateTime.UtcNow,
        UpdatedAt = DateTime.UtcNow,
        Items = new List<WarehousePlacementTaskItem>(items)
    };

    private static ReceivingInstrument BuildLine(long id = 301) => new()
    {
        ReceivingInstrumentId = id,
        ReceivingRecordId = 1,
        InstrumentTypeId = 5,
        ModelId = 7,
        SerialNumber = $"SN-{id}",
        Condition = "New",
        InspectionResult = "Pending",
        LocationId = 88,
        CreatedAt = DateTime.UtcNow,
        UpdatedAt = DateTime.UtcNow
    };

    private void SetupTask(WarehousePlacementTask? task) =>
        _tasks.Setup(t => t.GetByIdForUpdateAsync(42, It.IsAny<CancellationToken>()))
            .ReturnsAsync(task);

    private void SetupRecord(ReceivingRecord record) =>
        _receivingRecords.Setup(r => r.GetByIdWithDetailsAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(record);

    [Fact]
    public async Task Handle_Returns401_WhenCallerIsNotAuthenticated()
    {
        _currentUser.Setup(c => c.IsAuthenticated).Returns(false);
        _currentUser.Setup(c => c.UserId).Returns((long?)null);

        var result = await _sut.Handle(new CompleteWarehousePlacementTaskCommand(42), CancellationToken.None);

        result.StatusCode.Should().Be(401);
        _tasks.Verify(t => t.UpdateAsync(It.IsAny<WarehousePlacementTask>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_Returns404_WhenTaskDoesNotExist()
    {
        SetupTask(null);

        var result = await _sut.Handle(new CompleteWarehousePlacementTaskCommand(42), CancellationToken.None);

        result.StatusCode.Should().Be(404);
    }

    [Fact]
    public async Task Handle_Returns403_WhenCallerIsNotTheAssignee()
    {
        SetupTask(BuildTask(assignedToUserId: 99, items: [BuildItem("Completed")]));

        var result = await _sut.Handle(new CompleteWarehousePlacementTaskCommand(42), CancellationToken.None);

        result.StatusCode.Should().Be(403);
        _tasks.Verify(t => t.UpdateAsync(It.IsAny<WarehousePlacementTask>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_Returns409_WhenSomeItemsAreStillPending()
    {
        SetupTask(BuildTask(items: [BuildItem("Completed"), BuildItem("Pending")]));

        var result = await _sut.Handle(new CompleteWarehousePlacementTaskCommand(42), CancellationToken.None);

        result.StatusCode.Should().Be(409);
        _tasks.Verify(t => t.UpdateAsync(It.IsAny<WarehousePlacementTask>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_CompletesTheTask_WhenEveryItemIsConfirmed()
    {
        var task = BuildTask(items: [BuildItem("Completed"), BuildItem("Completed")]);
        SetupTask(task);
        SetupRecord(new ReceivingRecord
        {
            ReceivingRecordId = 1,
            ReceivingCode = "RCV-001",
            Status = ReceivingRecordStatus.InTransitToWarehouse,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        });

        var result = await _sut.Handle(new CompleteWarehousePlacementTaskCommand(42), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Data!.Status.Should().Be("Completed");
        task.Status.Should().Be("Completed");
        task.CompletedAt.Should().NotBeNull();
        _tasks.Verify(t => t.UpdateAsync(task, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_IsIdempotent_WhenTheTaskIsAlreadyCompleted()
    {
        var task = BuildTask("Completed", items: [BuildItem("Completed")]);
        SetupTask(task);

        var result = await _sut.Handle(new CompleteWarehousePlacementTaskCommand(42), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Data!.Status.Should().Be("Completed");
        _tasks.Verify(t => t.UpdateAsync(It.IsAny<WarehousePlacementTask>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Handle_OnlyMaterialisesInstruments_WhenTheDestinationIsAvailable(bool slotIsHeld)
    {
        var line = BuildLine();
        var record = new ReceivingRecord
        {
            ReceivingRecordId = 1,
            ReceivingCode = "RCV-001",
            Status = ReceivingRecordStatus.InTransitToWarehouse,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow,
            Instruments = new List<ReceivingInstrument> { line }
        };
        SetupTask(BuildTask(items: [BuildItem("Completed")]));
        SetupRecord(record);

        _instruments.Setup(i => i.GetOccupiedLocationIdsAsync(
                It.Is<IEnumerable<long>>(ids => ids.SequenceEqual(new[] { 88L })), null, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new HashSet<long>(slotIsHeld ? [88L] : []));
        if (slotIsHeld)
        {
            Func<Task> complete = () => _sut.Handle(new CompleteWarehousePlacementTaskCommand(42), CancellationToken.None);
            await complete.Should().ThrowAsync<BusinessRuleException>().WithMessage("*đang giữ chỗ*");
            _instruments.Verify(i => i.AddAsync(It.IsAny<Instrument>(), It.IsAny<CancellationToken>()), Times.Never);
            record.Status.Should().Be(ReceivingRecordStatus.InTransitToWarehouse);
            return;
        }

        await _sut.Handle(new CompleteWarehousePlacementTaskCommand(42), CancellationToken.None);

        // Đàn được ghi vào kho tại thời điểm hoàn thành phiếu xếp kho.
        _instruments.Verify(
            i => i.AddAsync(It.IsAny<Instrument>(), It.IsAny<CancellationToken>()),
            Times.Once);
        _transactions.Verify(
            t => t.AddAsync(It.IsAny<InventoryTransaction>(), It.IsAny<CancellationToken>()),
            Times.Once);

        // Phiếu nhập chuyển sang "chờ xác nhận nhập kho".
        record.Status.Should().Be(ReceivingRecordStatus.AwaitingWarehouseConfirmation);
        _receivingRecords.Verify(
            r => r.UpdateAsync(record, It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Fact]
    public async Task Handle_DoesNotMaterialiseTwice_WhenTheLineIsAlreadyMaterialised()
    {
        var line = BuildLine();
        line.MaterialisedInstrumentId = 555;
        var record = new ReceivingRecord
        {
            ReceivingRecordId = 1,
            ReceivingCode = "RCV-001",
            Status = ReceivingRecordStatus.InTransitToWarehouse,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow,
            Instruments = new List<ReceivingInstrument> { line }
        };
        SetupTask(BuildTask(items: [BuildItem("Completed")]));
        SetupRecord(record);

        await _sut.Handle(new CompleteWarehousePlacementTaskCommand(42), CancellationToken.None);

        _instruments.Verify(
            i => i.AddAsync(It.IsAny<Instrument>(), It.IsAny<CancellationToken>()),
            Times.Never);
        _transactions.Verify(
            t => t.AddAsync(It.IsAny<InventoryTransaction>(), It.IsAny<CancellationToken>()),
            Times.Never);
        record.Status.Should().Be(ReceivingRecordStatus.AwaitingWarehouseConfirmation);
    }
}
