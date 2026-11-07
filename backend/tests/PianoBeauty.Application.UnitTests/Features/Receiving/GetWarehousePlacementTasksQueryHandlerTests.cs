using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using FluentAssertions;
using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

/// <summary>
/// Unit tests for <see cref="GetWarehousePlacementTasksQueryHandler"/> — the
/// UC-58A visibility rules:
///   - The caller must be authenticated (401)
///   - A Business Owner / ADMIN may list every task
///   - A Warehouse Staff member may only list the tasks assigned to them; the
///     assignee filter is enforced server-side and overrides any client filter
///   - Pagination is clamped to a sane range
/// </summary>
public sealed class GetWarehousePlacementTasksQueryHandlerTests
{
    private const long OwnerId = 1;
    private const long StaffId = 2;

    private readonly Mock<IUnitOfWork> _uow = new(MockBehavior.Loose);
    private readonly Mock<IWarehousePlacementTaskRepository> _tasks = new(MockBehavior.Loose);
    private readonly Mock<IUserRepository> _users = new(MockBehavior.Loose);
    private readonly Mock<ICurrentUserService> _currentUser = new(MockBehavior.Loose);

    private readonly GetWarehousePlacementTasksQueryHandler _sut;

    public GetWarehousePlacementTasksQueryHandlerTests()
    {
        _uow.Setup(u => u.WarehousePlacementTasks).Returns(_tasks.Object);
        _currentUser.Setup(c => c.IsAuthenticated).Returns(true);
        _currentUser.Setup(c => c.UserId).Returns(OwnerId);

        _tasks.Setup(t => t.CountAsync(
                It.IsAny<long?>(), It.IsAny<long?>(), It.IsAny<string?>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(0);
        _tasks.Setup(t => t.GetAllAsync(
                It.IsAny<long?>(), It.IsAny<long?>(), It.IsAny<string?>(), It.IsAny<string?>(),
                It.IsAny<int>(), It.IsAny<int>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(Array.Empty<WarehousePlacementTask>());

        _sut = new GetWarehousePlacementTasksQueryHandler(
            _uow.Object, _users.Object, _currentUser.Object);
    }

    private static User BuildUser(long id, string roleCode) => new()
    {
        UserId = id,
        Username = $"user{id}",
        FullName = $"User {id}",
        PasswordHash = "!hash!",
        RoleId = roleCode.GetHashCode(),
        IsActive = true,
        Role = new Role { RoleId = roleCode.GetHashCode(), RoleCode = roleCode, RoleName = roleCode }
    };

    private void SetupActor(User? actor) =>
        _users.Setup(u => u.GetByIdAsync(It.IsAny<long>(), It.IsAny<CancellationToken>())).ReturnsAsync(actor);

    private static WarehousePlacementTask BuildTask(long id, long assignedToUserId, string status, params WarehousePlacementTaskItem[] items) => new()
    {
        WarehousePlacementTaskId = id,
        TaskCode = $"WPT-20261104-{id:D4}",
        ReceivingRecordId = 1,
        AssignedToUserId = assignedToUserId,
        CreatedByUserId = OwnerId,
        Status = status,
        CreatedAt = DateTime.UtcNow,
        UpdatedAt = DateTime.UtcNow,
        Items = new List<WarehousePlacementTaskItem>(items)
    };

    private static WarehousePlacementTaskItem BuildItem(string status) => new()
    {
        WarehousePlacementTaskItemId = 101,
        WarehousePlacementTaskId = 42,
        ReceivingInstrumentId = 301,
        TargetLocationId = 88,
        Status = status,
        CreatedAt = DateTime.UtcNow,
        UpdatedAt = DateTime.UtcNow
    };

    [Fact]
    public async Task Handle_Returns401_WhenCallerIsNotAuthenticated()
    {
        _currentUser.Setup(c => c.IsAuthenticated).Returns(false);
        _currentUser.Setup(c => c.UserId).Returns((long?)null);

        var result = await _sut.Handle(new GetWarehousePlacementTasksQuery(), CancellationToken.None);

        result.StatusCode.Should().Be(401);
    }

    [Fact]
    public async Task Handle_Returns401_WhenActorIsNotFound()
    {
        SetupActor(null);

        var result = await _sut.Handle(new GetWarehousePlacementTasksQuery(), CancellationToken.None);

        result.StatusCode.Should().Be(401);
    }

    [Fact]
    public async Task Handle_ReturnsEveryTask_ForABusinessOwner()
    {
        SetupActor(BuildUser(OwnerId, "BUSINESS_OWNER"));
        _tasks.Setup(t => t.GetAllAsync(
                It.IsAny<long?>(), It.IsAny<long?>(), It.IsAny<string?>(), It.IsAny<string?>(),
                It.IsAny<int>(), It.IsAny<int>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<WarehousePlacementTask>
            {
                BuildTask(1, StaffId, "Assigned", BuildItem("Pending")),
                BuildTask(2, StaffId, "Completed", BuildItem("Completed"))
            });

        var result = await _sut.Handle(new GetWarehousePlacementTasksQuery(), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Data!.Items.Should().HaveCount(2);
        result.Data.Items[0].TotalItemCount.Should().Be(1);
        result.Data.Items[0].CompletedItemCount.Should().Be(0);
        result.Data.Items[1].CompletedItemCount.Should().Be(1);

        _tasks.Verify(t => t.GetAllAsync(
            It.IsAny<long?>(), null, It.IsAny<string?>(), It.IsAny<string?>(),
            It.IsAny<int>(), It.IsAny<int>(), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_RestrictsWarehouseStaffToTheirOwnTasks()
    {
        _currentUser.Setup(c => c.UserId).Returns(StaffId);
        SetupActor(BuildUser(StaffId, "WAREHOUSE_STAFF"));

        var result = await _sut.Handle(
            new GetWarehousePlacementTasksQuery(AssignedToUserId: 99), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();

        // The client-supplied assignee is ignored: the server forces the caller's id.
        _tasks.Verify(t => t.GetAllAsync(
            It.IsAny<long?>(), StaffId, It.IsAny<string?>(), It.IsAny<string?>(),
            It.IsAny<int>(), It.IsAny<int>(), It.IsAny<CancellationToken>()), Times.Once);
        _tasks.Verify(t => t.CountAsync(
            It.IsAny<long?>(), StaffId, It.IsAny<string?>(), It.IsAny<string?>(),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_ClampsPageAndPageSize()
    {
        SetupActor(BuildUser(OwnerId, "BUSINESS_OWNER"));

        var result = await _sut.Handle(
            new GetWarehousePlacementTasksQuery(Page: 0, PageSize: 9999), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Data!.Page.Should().Be(1);
        result.Data.PageSize.Should().Be(100);
    }

    [Fact]
    public async Task Handle_PassesTheStatusAndSearchFiltersThrough()
    {
        SetupActor(BuildUser(OwnerId, "BUSINESS_OWNER"));

        await _sut.Handle(
            new GetWarehousePlacementTasksQuery(Status: "Assigned", Search: "WPT-2026"),
            CancellationToken.None);

        _tasks.Verify(t => t.GetAllAsync(
            It.IsAny<long?>(), null, "Assigned", "WPT-2026",
            It.IsAny<int>(), It.IsAny<int>(), It.IsAny<CancellationToken>()), Times.Once);
    }
}
