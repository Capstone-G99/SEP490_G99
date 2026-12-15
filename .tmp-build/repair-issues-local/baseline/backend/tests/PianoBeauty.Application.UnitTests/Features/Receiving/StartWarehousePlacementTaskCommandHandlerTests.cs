using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using FluentAssertions;
using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

/// <summary>
/// Unit tests for <see cref="StartWarehousePlacementTaskCommandHandler"/> — the
/// UC-58A lifecycle rule <c>Assigned</c> → <c>InProgress</c>:
///   - Only the assigned Warehouse Staff member may start the task (401 / 403)
///   - The task must exist (404)
///   - Starting an already running (or completed) task is idempotent
///   - <c>StartedAt</c> is stamped only on the first start
/// </summary>
public sealed class StartWarehousePlacementTaskCommandHandlerTests
{
    private const long StaffId = 2;

    private readonly Mock<IUnitOfWork> _uow = new(MockBehavior.Loose);
    private readonly Mock<IWarehousePlacementTaskRepository> _tasks = new(MockBehavior.Loose);
    private readonly Mock<ICurrentUserService> _currentUser = new(MockBehavior.Loose);

    private readonly StartWarehousePlacementTaskCommandHandler _sut;

    public StartWarehousePlacementTaskCommandHandlerTests()
    {
        _uow.Setup(u => u.WarehousePlacementTasks).Returns(_tasks.Object);
        _currentUser.Setup(c => c.IsAuthenticated).Returns(true);
        _currentUser.Setup(c => c.UserId).Returns(StaffId);

        _tasks.Setup(t => t.UpdateAsync(It.IsAny<WarehousePlacementTask>(), It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);
        _tasks.Setup(t => t.GetByIdAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((long id, CancellationToken _) => null);

        _sut = new StartWarehousePlacementTaskCommandHandler(_uow.Object, _currentUser.Object);
    }

    private static WarehousePlacementTask BuildTask(
        string status = "Assigned",
        long assignedToUserId = StaffId,
        DateTime? startedAt = null) => new()
    {
        WarehousePlacementTaskId = 42,
        TaskCode = "WPT-20261104-0001",
        ReceivingRecordId = 1,
        AssignedToUserId = assignedToUserId,
        CreatedByUserId = 1,
        Status = status,
        StartedAt = startedAt,
        CreatedAt = DateTime.UtcNow,
        UpdatedAt = DateTime.UtcNow
    };

    private void SetupTask(WarehousePlacementTask? task) =>
        _tasks.Setup(t => t.GetByIdForUpdateAsync(42, It.IsAny<CancellationToken>()))
            .ReturnsAsync(task);

    [Fact]
    public async Task Handle_Returns401_WhenCallerIsNotAuthenticated()
    {
        _currentUser.Setup(c => c.IsAuthenticated).Returns(false);
        _currentUser.Setup(c => c.UserId).Returns((long?)null);

        var result = await _sut.Handle(new StartWarehousePlacementTaskCommand(42), CancellationToken.None);

        result.StatusCode.Should().Be(401);
        _tasks.Verify(t => t.UpdateAsync(It.IsAny<WarehousePlacementTask>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_Returns404_WhenTaskDoesNotExist()
    {
        SetupTask(null);

        var result = await _sut.Handle(new StartWarehousePlacementTaskCommand(42), CancellationToken.None);

        result.StatusCode.Should().Be(404);
    }

    [Fact]
    public async Task Handle_Returns403_WhenCallerIsNotTheAssignee()
    {
        SetupTask(BuildTask(assignedToUserId: 99));

        var result = await _sut.Handle(new StartWarehousePlacementTaskCommand(42), CancellationToken.None);

        result.StatusCode.Should().Be(403);
        _tasks.Verify(t => t.UpdateAsync(It.IsAny<WarehousePlacementTask>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_TransitionsAssignedTaskToInProgress()
    {
        var task = BuildTask();
        SetupTask(task);

        var result = await _sut.Handle(new StartWarehousePlacementTaskCommand(42), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Data!.Status.Should().Be("InProgress");
        task.Status.Should().Be("InProgress");
        task.StartedAt.Should().NotBeNull();
        _tasks.Verify(t => t.UpdateAsync(task, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_IsIdempotent_WhenTaskIsAlreadyInProgress()
    {
        var startedAt = new DateTime(2026, 11, 4, 8, 0, 0, DateTimeKind.Utc);
        var task = BuildTask("InProgress", startedAt: startedAt);
        SetupTask(task);

        var result = await _sut.Handle(new StartWarehousePlacementTaskCommand(42), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Data!.Status.Should().Be("InProgress");
        task.StartedAt.Should().Be(startedAt);
        _tasks.Verify(t => t.UpdateAsync(It.IsAny<WarehousePlacementTask>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_IsIdempotent_WhenTaskIsAlreadyCompleted()
    {
        var task = BuildTask("Completed");
        SetupTask(task);

        var result = await _sut.Handle(new StartWarehousePlacementTaskCommand(42), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Data!.Status.Should().Be("Completed");
        _tasks.Verify(t => t.UpdateAsync(It.IsAny<WarehousePlacementTask>(), It.IsAny<CancellationToken>()), Times.Never);
    }
}
