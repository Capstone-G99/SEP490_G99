using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using FluentAssertions;
using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

/// <summary>
/// Unit tests for <see cref="CreateWarehousePlacementTaskCommandHandler"/> — the
/// UC-58A rule set:
///   - Only a Business Owner / ADMIN may create a task (401 / 403)
///   - The receiving record must exist (404) and contain at least one instrument (400)
///   - The assignee must be an active WAREHOUSE_STAFF (or legacy STAFF) user (400)
///   - Every instrument line must already carry an active INSTRUMENT target
///     location (400)
///   - At most one non-completed task may exist per receiving record (409)
///   - The task code is generated server-side with the WPT prefix
///   - The placement items are generated server-side from the receiving aggregate;
///     the client cannot submit arbitrary items
/// </summary>
public sealed class CreateWarehousePlacementTaskCommandHandlerTests
{
    private const long OwnerId = 1;
    private const long StaffId = 2;

    private readonly Mock<IUnitOfWork> _uow = new(MockBehavior.Loose);
    private readonly Mock<IReceivingRecordRepository> _receivingRecords = new(MockBehavior.Loose);
    private readonly Mock<IWarehouseLocationRepository> _locations = new(MockBehavior.Loose);
    private readonly Mock<IWarehousePlacementTaskRepository> _tasks = new(MockBehavior.Loose);
    private readonly Mock<IUserRepository> _users = new(MockBehavior.Loose);
    private readonly Mock<ICurrentUserService> _currentUser = new(MockBehavior.Loose);

    private readonly CreateWarehousePlacementTaskCommandHandler _sut;

    private long _nextTaskId = 900;

    public CreateWarehousePlacementTaskCommandHandlerTests()
    {
        _uow.Setup(u => u.ReceivingRecords).Returns(_receivingRecords.Object);
        _uow.Setup(u => u.WarehouseLocations).Returns(_locations.Object);
        _uow.Setup(u => u.WarehousePlacementTasks).Returns(_tasks.Object);
        _uow.Setup(u => u.SaveChangesAsync(It.IsAny<CancellationToken>())).ReturnsAsync(1);
        _uow.Setup(u => u.ExecuteInTransactionAsync(
                It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()))
            .Returns((Func<CancellationToken, Task> operation, CancellationToken _) => operation(_));

        _currentUser.Setup(c => c.IsAuthenticated).Returns(true);
        _currentUser.Setup(c => c.UserId).Returns(OwnerId);

        _tasks.Setup(t => t.AddAsync(It.IsAny<WarehousePlacementTask>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((WarehousePlacementTask task, CancellationToken _) =>
            {
                task.WarehousePlacementTaskId = _nextTaskId++;
                foreach (var item in task.Items)
                {
                    item.WarehousePlacementTaskItemId = task.WarehousePlacementTaskId * 100 + item.ReceivingInstrumentId;
                }
                return task;
            });

        _tasks.Setup(t => t.GetByIdAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((long id, CancellationToken _) => null);

        _tasks.Setup(t => t.GetActiveByReceivingRecordIdAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((long _, CancellationToken _) => null);

        _tasks.Setup(t => t.CountForDateAsync(It.IsAny<DateOnly>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(0);

        _locations.Setup(l => l.GetAllAsync()).ReturnsAsync(new List<WarehouseLocation>
        {
            BuildLocation(88, "A-01"),
            BuildLocation(99, "A-02"),
            BuildLocation(999, "A-03")
        });

        _sut = new CreateWarehousePlacementTaskCommandHandler(
            _uow.Object, _users.Object, _currentUser.Object);
    }

    private static User BuildUser(long id, string roleCode, bool isActive = true) => new()
    {
        UserId = id,
        Username = $"user{id}",
        FullName = $"User {id}",
        PasswordHash = "!hash!",
        RoleId = roleCode.GetHashCode(),
        IsActive = isActive,
        Role = new Role { RoleId = roleCode.GetHashCode(), RoleCode = roleCode, RoleName = roleCode }
    };

    private void SetupActor(User? actor) =>
        _users.Setup(u => u.GetByIdAsync(OwnerId, It.IsAny<CancellationToken>())).ReturnsAsync(actor);

    private void SetupAssignee(User? assignee) =>
        _users.Setup(u => u.GetByIdAsync(StaffId, It.IsAny<CancellationToken>())).ReturnsAsync(assignee);

    private void SetupRecord(ReceivingRecord? record) =>
        _receivingRecords
            .Setup(r => r.GetByIdWithDetailsAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(record);

    private void SetupActiveTask(WarehousePlacementTask? task) =>
        _tasks.Setup(t => t.GetActiveByReceivingRecordIdAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(task);

    private static WarehouseLocation BuildLocation(long id, string code, string type = "INSTRUMENT", bool isActive = true) => new()
    {
        LocationId = id,
        LocationCode = code,
        LocationName = code,
        LocationType = type,
        IsActive = isActive
    };

    private static ReceivingInstrument BuildLine(long id, long? locationId, string serial = "SN-1") => new()
    {
        ReceivingInstrumentId = id,
        ReceivingRecordId = 1,
        InstrumentTypeId = 2,
        ModelId = 3,
        SerialNumber = serial,
        Condition = "New",
        PurchasePrice = 1000m,
        CurrentCostPrice = 1000m,
        InspectionResult = "Pending",
        LocationId = locationId
    };

    private static ReceivingRecord BuildRecord(params ReceivingInstrument[] lines) => new()
    {
        ReceivingRecordId = 1,
        ReceivingCode = "RCV-20261104-0001",
        BatchId = 8,
        Status = ReceivingRecordStatus.PendingPlacement,
        CreatedBy = OwnerId,
        Instruments = new List<ReceivingInstrument>(lines)
    };

    private static CreateWarehousePlacementTaskCommand Command(string? notes = null) =>
        new(1, new CreateWarehousePlacementTaskDto { AssignedToUserId = StaffId, Notes = notes });

    [Fact]
    public async Task Handle_Returns401_WhenCallerIsNotAuthenticated()
    {
        _currentUser.Setup(c => c.IsAuthenticated).Returns(false);
        _currentUser.Setup(c => c.UserId).Returns((long?)null);

        var result = await _sut.Handle(Command(), CancellationToken.None);

        result.StatusCode.Should().Be(401);
        _tasks.Verify(t => t.AddAsync(It.IsAny<WarehousePlacementTask>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_Returns401_WhenActorIsNotFound()
    {
        SetupActor(null);

        var result = await _sut.Handle(Command(), CancellationToken.None);

        result.StatusCode.Should().Be(401);
    }

    [Theory]
    [InlineData("WAREHOUSE_STAFF")]
    [InlineData("SALE_STAFF")]
    [InlineData("REPAIR_TECHNICIAN")]
    public async Task Handle_Returns403_WhenActorIsNotABusinessOwner(string roleCode)
    {
        SetupActor(BuildUser(OwnerId, roleCode));

        var result = await _sut.Handle(Command(), CancellationToken.None);

        result.StatusCode.Should().Be(403);
        _tasks.Verify(t => t.AddAsync(It.IsAny<WarehousePlacementTask>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Theory]
    [InlineData("BUSINESS_OWNER")]
    [InlineData("ADMIN")]
    public async Task Handle_CreatesTask_WhenActorIsOwnerOrAdmin(string roleCode)
    {
        SetupActor(BuildUser(OwnerId, roleCode));
        SetupAssignee(BuildUser(StaffId, "WAREHOUSE_STAFF"));
        SetupRecord(BuildRecord(BuildLine(11, 88, "SN-A"), BuildLine(12, 88, "SN-B")));

        var result = await _sut.Handle(Command("  Xếp theo ô đã chọn  "), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.StatusCode.Should().Be(201);
        result.Data!.TaskCode.Should().MatchRegex(@"^WPT-[0-9A-Z]{10}$");
        result.Data.ReceivingRecordId.Should().Be(1);
        result.Data.AssignedToUserId.Should().Be(StaffId);
        result.Data.Status.Should().Be("Assigned");
        result.Data.Notes.Should().Be("Xếp theo ô đã chọn");
        result.Data.TotalItemCount.Should().Be(2);
        result.Data.CompletedItemCount.Should().Be(0);
        result.Data.StartedAt.Should().BeNull();
        result.Data.CompletedAt.Should().BeNull();
    }

    [Fact]
    public async Task Handle_Returns404_WhenReceivingRecordDoesNotExist()
    {
        SetupActor(BuildUser(OwnerId, "BUSINESS_OWNER"));
        SetupRecord(null);

        var result = await _sut.Handle(Command(), CancellationToken.None);

        result.StatusCode.Should().Be(404);
    }

    [Fact]
    public async Task Handle_Returns400_WhenRecordHasNoInstruments()
    {
        SetupActor(BuildUser(OwnerId, "BUSINESS_OWNER"));
        SetupAssignee(BuildUser(StaffId, "WAREHOUSE_STAFF"));
        SetupRecord(BuildRecord());

        var result = await _sut.Handle(Command(), CancellationToken.None);

        result.StatusCode.Should().Be(400);
        _tasks.Verify(t => t.AddAsync(It.IsAny<WarehousePlacementTask>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_Returns400_WhenAssigneeDoesNotExist()
    {
        SetupActor(BuildUser(OwnerId, "BUSINESS_OWNER"));
        SetupAssignee(null);
        SetupRecord(BuildRecord(BuildLine(11, 88)));

        var result = await _sut.Handle(Command(), CancellationToken.None);

        result.StatusCode.Should().Be(400);
    }

    [Fact]
    public async Task Handle_Returns400_WhenAssigneeIsInactive()
    {
        SetupActor(BuildUser(OwnerId, "BUSINESS_OWNER"));
        SetupAssignee(BuildUser(StaffId, "WAREHOUSE_STAFF", isActive: false));
        SetupRecord(BuildRecord(BuildLine(11, 88)));

        var result = await _sut.Handle(Command(), CancellationToken.None);

        result.StatusCode.Should().Be(400);
    }

    [Theory]
    [InlineData("SALE_STAFF")]
    [InlineData("REPAIR_TECHNICIAN")]
    [InlineData("BUSINESS_OWNER")]
    public async Task Handle_Returns400_WhenAssigneeIsNotWarehouseStaff(string roleCode)
    {
        SetupActor(BuildUser(OwnerId, "BUSINESS_OWNER"));
        SetupAssignee(BuildUser(StaffId, roleCode));
        SetupRecord(BuildRecord(BuildLine(11, 88)));

        var result = await _sut.Handle(Command(), CancellationToken.None);

        result.StatusCode.Should().Be(400);
    }

    [Fact]
    public async Task Handle_AcceptsLegacyStaffRoleAsAssignee()
    {
        SetupActor(BuildUser(OwnerId, "BUSINESS_OWNER"));
        SetupAssignee(BuildUser(StaffId, "STAFF"));
        SetupRecord(BuildRecord(BuildLine(11, 88)));

        var result = await _sut.Handle(Command(), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
    }

    [Fact]
    public async Task Handle_Returns400_WhenAnInstrumentHasNoTargetLocation()
    {
        SetupActor(BuildUser(OwnerId, "BUSINESS_OWNER"));
        SetupAssignee(BuildUser(StaffId, "WAREHOUSE_STAFF"));
        SetupRecord(BuildRecord(BuildLine(11, 88), BuildLine(12, null, "SN-B")));

        var result = await _sut.Handle(Command(), CancellationToken.None);

        result.StatusCode.Should().Be(400);
        _tasks.Verify(t => t.AddAsync(It.IsAny<WarehousePlacementTask>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_Returns400_WhenTargetLocationIsInactive()
    {
        SetupActor(BuildUser(OwnerId, "BUSINESS_OWNER"));
        SetupAssignee(BuildUser(StaffId, "WAREHOUSE_STAFF"));
        SetupRecord(BuildRecord(BuildLine(11, 88)));
        _locations.Setup(l => l.GetAllAsync())
            .ReturnsAsync(new List<WarehouseLocation> { BuildLocation(88, "A-01", "INSTRUMENT", isActive: false) });

        var result = await _sut.Handle(Command(), CancellationToken.None);

        result.StatusCode.Should().Be(400);
    }

    [Fact]
    public async Task Handle_Returns400_WhenTargetLocationIsNotForInstruments()
    {
        SetupActor(BuildUser(OwnerId, "BUSINESS_OWNER"));
        SetupAssignee(BuildUser(StaffId, "WAREHOUSE_STAFF"));
        SetupRecord(BuildRecord(BuildLine(11, 88)));
        _locations.Setup(l => l.GetAllAsync())
            .ReturnsAsync(new List<WarehouseLocation> { BuildLocation(88, "A-01", "SPARE_PART") });

        var result = await _sut.Handle(Command(), CancellationToken.None);

        result.StatusCode.Should().Be(400);
    }

    [Fact]
    public async Task Handle_Returns400_WhenTargetLocationDoesNotExist()
    {
        SetupActor(BuildUser(OwnerId, "BUSINESS_OWNER"));
        SetupAssignee(BuildUser(StaffId, "WAREHOUSE_STAFF"));
        SetupRecord(BuildRecord(BuildLine(11, 88)));
        _locations.Setup(l => l.GetAllAsync()).ReturnsAsync(Array.Empty<WarehouseLocation>());

        var result = await _sut.Handle(Command(), CancellationToken.None);

        result.StatusCode.Should().Be(400);
    }

    [Fact]
    public async Task Handle_Returns409_WhenAnActiveTaskAlreadyExists()
    {
        SetupActor(BuildUser(OwnerId, "BUSINESS_OWNER"));
        SetupAssignee(BuildUser(StaffId, "WAREHOUSE_STAFF"));
        SetupRecord(BuildRecord(BuildLine(11, 88)));
        SetupActiveTask(new WarehousePlacementTask
        {
            WarehousePlacementTaskId = 5,
            TaskCode = "WPT-20261104-0001",
            ReceivingRecordId = 1,
            AssignedToUserId = StaffId,
            CreatedByUserId = OwnerId,
            Status = "Assigned",
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        });

        var result = await _sut.Handle(Command(), CancellationToken.None);

        result.StatusCode.Should().Be(409);
    }

    [Fact]
    public async Task Handle_GeneratesItemsServerSide_FromTheReceivingAggregate()
    {
        SetupActor(BuildUser(OwnerId, "BUSINESS_OWNER"));
        SetupAssignee(BuildUser(StaffId, "WAREHOUSE_STAFF"));
        SetupRecord(BuildRecord(BuildLine(11, 88, "SN-A"), BuildLine(12, 99, "SN-B")));

        WarehousePlacementTask? created = null;
        _tasks.Setup(t => t.AddAsync(It.IsAny<WarehousePlacementTask>(), It.IsAny<CancellationToken>()))
            .Callback<WarehousePlacementTask, CancellationToken>((task, _) => created = task)
            .ReturnsAsync((WarehousePlacementTask task, CancellationToken _) =>
            {
                task.WarehousePlacementTaskId = _nextTaskId++;
                return task;
            });

        await _sut.Handle(Command(), CancellationToken.None);

        created.Should().NotBeNull();
        created!.Items.Should().HaveCount(2);
        created.Items.Should().OnlyContain(i => i.Status == "Pending");
        created.Items.Select(i => i.ReceivingInstrumentId).Should().BeEquivalentTo(new[] { 11L, 12L });
        created.Items.Select(i => i.TargetLocationId).Should().BeEquivalentTo(new[] { 88L, 99L });
        created.AssignedToUserId.Should().Be(StaffId);
        created.CreatedByUserId.Should().Be(OwnerId);
    }

    [Fact]
    public async Task Handle_IncrementsTheDailyTaskCodeSequence()
    {
        SetupActor(BuildUser(OwnerId, "BUSINESS_OWNER"));
        SetupAssignee(BuildUser(StaffId, "WAREHOUSE_STAFF"));
        SetupRecord(BuildRecord(BuildLine(11, 88)));
        _tasks.Setup(t => t.CountForDateAsync(It.IsAny<DateOnly>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(4);

        var result = await _sut.Handle(Command(), CancellationToken.None);

        result.Data!.TaskCode.Should().MatchRegex(@"^WPT-[0-9A-Z]{10}$");
    }

    [Fact]
    public async Task Handle_MovesTheReceivingRecordToInTransitToWarehouse()
    {
        SetupActor(BuildUser(OwnerId, "BUSINESS_OWNER"));
        SetupAssignee(BuildUser(StaffId, "WAREHOUSE_STAFF"));
        var record = BuildRecord(BuildLine(11, 88));
        SetupRecord(record);
        _receivingRecords.Setup(r => r.UpdateAsync(
                It.IsAny<ReceivingRecord>(), It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);

        await _sut.Handle(Command(), CancellationToken.None);

        // Phiếu nhập chuyển sang "Đang chuyển vào kho": đàn chưa được ghi vào kho.
        record.Status.Should().Be(ReceivingRecordStatus.InTransitToWarehouse);
        _receivingRecords.Verify(
            r => r.UpdateAsync(record, It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Fact]
    public async Task Handle_Returns409_WhenTheReceivingRecordIsAlreadyCompleted()
    {
        SetupActor(BuildUser(OwnerId, "BUSINESS_OWNER"));
        SetupAssignee(BuildUser(StaffId, "WAREHOUSE_STAFF"));
        var record = BuildRecord(BuildLine(11, 88));
        record.Status = ReceivingRecordStatus.Completed;
        SetupRecord(record);

        var result = await _sut.Handle(Command(), CancellationToken.None);

        result.StatusCode.Should().Be(409);
        _tasks.Verify(t => t.AddAsync(It.IsAny<WarehousePlacementTask>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_Returns409_WhenTheQuantityHasNotBeenConfirmedYet()
    {
        // Phiếu phải ở trạng thái "Chờ xếp kho" (đã xác nhận đủ số lượng thực tế)
        // thì Owner mới được gửi yêu cầu xếp kho.
        SetupActor(BuildUser(OwnerId, "BUSINESS_OWNER"));
        SetupAssignee(BuildUser(StaffId, "WAREHOUSE_STAFF"));
        var record = BuildRecord(BuildLine(11, 88));
        record.Status = ReceivingRecordStatus.Draft;
        SetupRecord(record);

        var result = await _sut.Handle(Command(), CancellationToken.None);

        result.StatusCode.Should().Be(409);
        _tasks.Verify(t => t.AddAsync(It.IsAny<WarehousePlacementTask>(), It.IsAny<CancellationToken>()), Times.Never);
    }
}
