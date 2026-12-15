using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using FluentAssertions;
using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

/// <summary>
/// Unit tests for <see cref="CompleteWarehousePlacementTaskItemCommandHandler"/> —
/// the UC-58A item lifecycle rule <c>Pending</c> → <c>Completed</c>:
///   - Only the assigned Warehouse Staff member may confirm an item (401 / 403)
///   - The task (404) and the item inside the task (404) must exist
///   - Confirming an item of a completed task is rejected (409)
///   - Confirming an already confirmed item is idempotent
///   - The confirmation records the actor, the timestamp and the optional note
/// </summary>
public sealed class CompleteWarehousePlacementTaskItemCommandHandlerTests
{
    private const long StaffId = 2;

    private readonly Mock<IUnitOfWork> _uow = new(MockBehavior.Loose);
    private readonly Mock<IWarehousePlacementTaskRepository> _tasks = new(MockBehavior.Loose);
    private readonly Mock<ICurrentUserService> _currentUser = new(MockBehavior.Loose);

    private readonly CompleteWarehousePlacementTaskItemCommandHandler _sut;

    public CompleteWarehousePlacementTaskItemCommandHandlerTests()
    {
        _uow.Setup(u => u.WarehousePlacementTasks).Returns(_tasks.Object);
        _currentUser.Setup(c => c.IsAuthenticated).Returns(true);
        _currentUser.Setup(c => c.UserId).Returns(StaffId);

        _tasks.Setup(t => t.UpdateItemAsync(It.IsAny<WarehousePlacementTaskItem>(), It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);
        _tasks.Setup(t => t.GetByIdAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((long id, CancellationToken _) => null);

        _sut = new CompleteWarehousePlacementTaskItemCommandHandler(_uow.Object, _currentUser.Object);
    }

    private static WarehousePlacementTaskItem BuildItem(string status = "Pending") => new()
    {
        WarehousePlacementTaskItemId = 101,
        WarehousePlacementTaskId = 42,
        ReceivingInstrumentId = 301,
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
        CreatedByUserId = 1,
        Status = status,
        CreatedAt = DateTime.UtcNow,
        UpdatedAt = DateTime.UtcNow,
        Items = new List<WarehousePlacementTaskItem>(items)
    };

    private void SetupTask(WarehousePlacementTask? task) =>
        _tasks.Setup(t => t.GetByIdForUpdateAsync(42, It.IsAny<CancellationToken>()))
            .ReturnsAsync(task);

    [Fact]
    public async Task Handle_Returns401_WhenCallerIsNotAuthenticated()
    {
        _currentUser.Setup(c => c.IsAuthenticated).Returns(false);
        _currentUser.Setup(c => c.UserId).Returns((long?)null);

        var result = await _sut.Handle(
            new CompleteWarehousePlacementTaskItemCommand(42, 101), CancellationToken.None);

        result.StatusCode.Should().Be(401);
        _tasks.Verify(t => t.UpdateItemAsync(It.IsAny<WarehousePlacementTaskItem>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_Returns404_WhenTaskDoesNotExist()
    {
        SetupTask(null);

        var result = await _sut.Handle(
            new CompleteWarehousePlacementTaskItemCommand(42, 101), CancellationToken.None);

        result.StatusCode.Should().Be(404);
    }

    [Fact]
    public async Task Handle_Returns403_WhenCallerIsNotTheAssignee()
    {
        SetupTask(BuildTask(assignedToUserId: 99, items: [BuildItem()]));

        var result = await _sut.Handle(
            new CompleteWarehousePlacementTaskItemCommand(42, 101), CancellationToken.None);

        result.StatusCode.Should().Be(403);
        _tasks.Verify(t => t.UpdateItemAsync(It.IsAny<WarehousePlacementTaskItem>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_Returns404_WhenItemDoesNotBelongToTheTask()
    {
        SetupTask(BuildTask(items: [BuildItem()]));

        var result = await _sut.Handle(
            new CompleteWarehousePlacementTaskItemCommand(42, 999), CancellationToken.None);

        result.StatusCode.Should().Be(404);
    }

    [Fact]
    public async Task Handle_Returns409_WhenTheTaskIsAlreadyCompleted()
    {
        SetupTask(BuildTask("Completed", items: [BuildItem()]));

        var result = await _sut.Handle(
            new CompleteWarehousePlacementTaskItemCommand(42, 101), CancellationToken.None);

        result.StatusCode.Should().Be(409);
        _tasks.Verify(t => t.UpdateItemAsync(It.IsAny<WarehousePlacementTaskItem>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_ConfirmsTheItem_AndRecordsActorTimestampAndNote()
    {
        var item = BuildItem();
        SetupTask(BuildTask(items: [item]));

        var result = await _sut.Handle(
            new CompleteWarehousePlacementTaskItemCommand(42, 101, "  Đã xếp vào ô A-01  "),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        item.Status.Should().Be("Completed");
        item.CompletedByUserId.Should().Be(StaffId);
        item.CompletedAt.Should().NotBeNull();
        item.Note.Should().Be("Đã xếp vào ô A-01");
        _tasks.Verify(t => t.UpdateItemAsync(item, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_IsIdempotent_WhenTheItemIsAlreadyConfirmed()
    {
        var completedAt = new DateTime(2026, 11, 4, 9, 30, 0, DateTimeKind.Utc);
        var item = BuildItem("Completed");
        item.CompletedByUserId = StaffId;
        item.CompletedAt = completedAt;
        item.Note = "ghi chú cũ";
        SetupTask(BuildTask(items: [item]));

        var result = await _sut.Handle(
            new CompleteWarehousePlacementTaskItemCommand(42, 101, "ghi chú mới"),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        item.CompletedAt.Should().Be(completedAt);
        item.Note.Should().Be("ghi chú cũ");
        _tasks.Verify(t => t.UpdateItemAsync(It.IsAny<WarehousePlacementTaskItem>(), It.IsAny<CancellationToken>()), Times.Never);
    }
}
