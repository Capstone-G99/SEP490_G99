using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Controllers;
using PianoBeauty.API.Services;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Repairs.DTOs;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.Infrastructure.Persistence.Repositories;

namespace PianoBeauty.API.IntegrationTests;

public sealed class RepairAssignmentTests : IDisposable
{
    private readonly PianoBeautyDbContext db = new(new DbContextOptionsBuilder<PianoBeautyDbContext>()
        .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
    private sealed class Actor(long id) : ICurrentUserService
    {
        public long? UserId => id;
        public bool IsAuthenticated => true;
    }

    private RepairOrdersController Controller(long id, string role)
    {
        var controller = RepairControllerFactory.Create(db, new Actor(id));
        controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext
            {
                User = new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.Role, role)], "test"))
            }
        };
        return controller;
    }
    private RepairOrdersController Owner => Controller(1, "BUSINESS_OWNER");
    private RepairOrdersController Tech(long id = 7) => Controller(id, "REPAIR_TECHNICIAN");

    private async Task Seed()
    {
        var technicianRole = new Role { RoleId = 5, RoleCode = "REPAIR_TECHNICIAN", RoleName = "Technician" };
        db.Users.AddRange(
            new User
        {
            UserId = 1,
            Username = "owner",
            FullName = "Quản lý kho",
            PasswordHash = "test",
            Role = new Role { RoleId = 1, RoleCode = "BUSINESS_OWNER", RoleName = "Owner" },
            IsActive = true
        },
            new User { UserId = 7, Username = "tech7", FullName = "KTV 7", PasswordHash = "test", Role = technicianRole, IsActive = true },
            new User { UserId = 8, Username = "tech8", FullName = "KTV 8", PasswordHash = "test", Role = technicianRole, IsActive = true });
        db.Brands.Add(new Brand { BrandId = 1, BrandName = "Yamaha" });
        db.InstrumentTypes.Add(new InstrumentType { InstrumentTypeId = 1, TypeName = "Piano" });
        db.InstrumentModels.Add(new InstrumentModel { ModelId = 1, BrandId = 1, InstrumentTypeId = 1, ModelName = "U3" });
        for (var id = 1; id <= 3; id++)
            db.Instruments.Add(new Instrument
            {
                InstrumentId = id,
                InventoryNumber = $"I-{id}",
                Condition = "Used",
                Status = "Out-for-repair",
                InstrumentTypeId = 1,
                ModelId = 1
            });
        await db.SaveChangesAsync();
    }

    private async Task<RepairAssignment> AssignTwo()
    {
        var response = Assert.IsType<ObjectResult>(await Owner.CreateAssignment(new([1, 2], 7, DateTimeOffset.UtcNow.AddHours(1), "Kiểm tra"), default));
        response.StatusCode.Should().Be(201);
        return await db
            .Set<RepairAssignment>()
            .Include(a => a.Items)
            .ThenInclude(i => i.RepairOrder)
            .SingleAsync();
    }

    [Fact]
    public async Task OwnerCanCancelOneInstrumentThenRemainingWork()
    {
        await Seed();
        var assignment = await AssignTwo();
        var id = assignment.RepairAssignmentId;
        var first = assignment.Items.First().RepairOrderId;
        Assert.IsType<OkObjectResult>(await Owner.CancelAssignment(id, new(first, "Không sửa đàn này"), default));
        var orders = await db.RepairOrders.AsNoTracking().OrderBy(o => o.RepairOrderId).ToListAsync();
        orders.Count(o => o.Status == "CANCELLED").Should().Be(1);
        orders.Count(o => o.Status == "PENDING").Should().Be(1);
        Assert.IsType<OkObjectResult>(await Owner.CancelAssignment(id, new(null, "Hủy phiếu"), default));
        (await db.RepairOrders.AsNoTracking().ToListAsync()).Should().OnlyContain(o => o.Status == "CANCELLED");
        (await db.BusinessAuditEntries.CountAsync(a => a.Action == "RepairDeadlineOwnerCancelled")).Should().Be(2);
    }

    [Fact]
    public async Task CancellationRejectsInstrumentAlreadyBeingInspectedAndEntireMixedAssignment()
    {
        await Seed();
        var assignment = await AssignTwo();
        var id = assignment.RepairAssignmentId;
        var inspecting = assignment.Items.First().RepairOrder;
        var inspectingId = inspecting.RepairOrderId;
        inspecting.Status = "INSPECTING";
        await db.SaveChangesAsync();
        Assert.Equal(409, Assert.IsType<ObjectResult>(await Owner.CancelAssignment(id, new(inspectingId, "Hủy"), default)).StatusCode);
        Assert.Equal(409, Assert.IsType<ObjectResult>(await Owner.CancelAssignment(id, new(null, "Hủy"), default)).StatusCode);
        (await db.RepairOrders.AsNoTracking().ToListAsync()).Should().NotContain(o => o.Status == "CANCELLED");
    }

    [Fact]
    public async Task AssignmentIsCreatedForAllInstrumentsOrNone()
    {
        await Seed();
        Assert.IsType<BadRequestObjectResult>(await Owner.CreateAssignment(new([1, 2], 7, DateTimeOffset.UtcNow.AddHours(-1), null), default));
        Assert.IsType<BadRequestObjectResult>(await Owner.CreateAssignment(new([1, 1], 7, DateTimeOffset.UtcNow.AddHours(1), null), default));
        (await db.RepairOrders.CountAsync()).Should().Be(0);
        var assignment = await AssignTwo();
        var rows = await new RepairOrderRepository(db).GetAllAsync(technicianId: 7);
        rows
            .Select(order => order.InstrumentId)
            .Should()
            .BeEquivalentTo(new long[] { 1, 2 });
        rows
            .Select(order => RepairMappings.ToOrderDto(order).Deadline)
            .Should()
            .OnlyContain(deadline => deadline == assignment.Deadline);
        Assert.IsType<ConflictObjectResult>(await Owner.CreateAssignment(new([1, 3], 7, DateTimeOffset.UtcNow.AddHours(1), null), default));
        (await db.RepairOrders.CountAsync()).Should().Be(2);
        (await db.Instruments.FindAsync(3L))!.Status.Should().Be("Out-for-repair");
    }

    [Theory]
    [InlineData("extend")]
    [InlineData("reassign")]
    [InlineData("cancel")]
    public async Task OwnerResolvesOnlyOpenWorkAfterTechnicianSendsOverdueReason(string action)
    {
        await Seed();
        var assignment = await AssignTwo();
        Assert.IsType<ConflictObjectResult>(await Tech().RequestOverdue(assignment.RepairAssignmentId, new("Chờ kiểm tra"), default));
        assignment = await db
            .Set<RepairAssignment>()
            .Include(a => a.Items)
            .ThenInclude(i => i.RepairOrder)
            .SingleAsync();
        var finished = assignment.Items.Single(i => i.RepairOrder.InstrumentId == 1).RepairOrder;
        var open = assignment.Items.Single(i => i.RepairOrder.InstrumentId == 2).RepairOrder;
        var openId = open.RepairOrderId;
        var assignmentId = assignment.RepairAssignmentId;
        finished.Status = "COMPLETED";
        assignment.Deadline = DateTime.UtcNow.AddMinutes(-1);
        await db.SaveChangesAsync();
        Assert.IsType<ConflictObjectResult>(await Tech().Update(
            openId,
            new()
        {
            TechnicianId = 7,
            Status = "INSPECTING"
        },
            default));
        Assert.IsType<ForbidResult>(await Tech(8).RequestOverdue(assignmentId, new("Không được giao"), default));
        Assert.IsType<BadRequestObjectResult>(await Tech().RequestOverdue(assignmentId, new(" "), default));
        Assert.IsType<OkObjectResult>(await Tech().RequestOverdue(assignmentId, new("Chờ kiểm tra"), default));
        Assert.IsType<ConflictObjectResult>(await Tech().RequestOverdue(assignmentId, new("Lặp yêu cầu"), default));

        var deadline = DateTimeOffset.UtcNow.AddDays(1);
        Assert.IsType<OkObjectResult>(await Owner.ResolveOverdue(
            assignmentId,
            new(action, action == "cancel" ? null : deadline, action == "reassign" ? 8 : null),
                default));
        var items = await db.RepairOrders.AsNoTracking().OrderBy(o => o.InstrumentId).ToListAsync();
        items[0].Status.Should().Be("COMPLETED");
        items[0].TechnicianId.Should().Be(7);
        items[1].Status.Should().Be(action == "cancel" ? "CANCELLED" : "PENDING");
        items[1].TechnicianId.Should().Be(action == "reassign" ? 8 : 7);
        if (action == "reassign")
            Assert.IsType<ForbidResult>(await Tech().GetById(openId, default));
        var saved = await db.Set<RepairAssignment>().SingleAsync();
        saved.OverdueReason.Should().BeNull();
        if (action != "cancel")
            saved.Deadline.Should().Be(deadline.UtcDateTime);
        var events = await db.BusinessAuditEntries
            .AsNoTracking()
            .Where(e => e.Action != "RepairDeadlineCreated")
            .OrderBy(e => e.BusinessAuditEntryId)
                .ToListAsync();
        events.Should().HaveCount(2);
        events[0].AfterValue.Should().Be("Chờ kiểm tra");
        events[1].Action.Should().Be(action switch
        {
            "extend" => "RepairDeadlineExtended",
            "reassign" => "RepairDeadlineReassigned",
            _ => "RepairDeadlineCancelled"
        });
        Assert.IsType<ConflictObjectResult>(await Owner.ResolveOverdue(assignmentId, new(action, deadline, 8), default));
    }

    [Fact]
    public async Task OwnerCanReassignOverdueWorkBeforeTheTechnicianSubmitsAReason()
    {
        await Seed();
        var assignment = await AssignTwo();
        var id = assignment.RepairAssignmentId;
        var orderId = assignment.Items.First().RepairOrderId;
        var deadline = DateTimeOffset.UtcNow.AddHours(2);
        Assert.IsType<ConflictObjectResult>(await Owner.ResolveOverdue(id, new("reassign", deadline, 8), default));
        assignment = await db
            .Set<RepairAssignment>()
            .Include(a => a.Items)
            .ThenInclude(i => i.RepairOrder)
            .SingleAsync();
        var order = assignment.Items.Single(i => i.RepairOrderId == orderId).RepairOrder;
        order.Status = "IN_PROGRESS";
        order.StartDate = DateTime.UtcNow.AddSeconds(-1);
        assignment.Deadline = DateTime.UtcNow.AddMinutes(-1);
        await db.SaveChangesAsync();
        Assert.IsType<ConflictObjectResult>(await Owner.ResolveOverdue(id, new("extend", deadline, null), default));
        Assert.IsType<BadRequestObjectResult>(await Owner.ResolveOverdue(id, new("reassign", deadline, 7), default));
        Assert.IsType<BadRequestObjectResult>(await Owner.ResolveOverdue(id, new("reassign", null, 8), default));
        Assert.IsType<OkObjectResult>(await Owner.ResolveOverdue(id, new("reassign", deadline, 8), default));
        Assert.IsType<ForbidResult>(await Tech().GetById(orderId, default));
        Assert.IsType<ForbidResult>(await Tech().RequestOverdue(id, new("Lý do của KTV cũ"), default));

        var rows = await new RepairOrderRepository(db).GetAllAsync(technicianId: 8);
        rows.Should().HaveCount(2);
        rows.Single(o => o.RepairOrderId == orderId).Status.Should().Be("IN_PROGRESS");
        rows
            .Select(o => RepairMappings.ToOrderDto(o).Deadline)
            .Should()
            .OnlyContain(date => date == deadline.UtcDateTime);

        var response = Assert.IsType<OkObjectResult>(await Owner.GetAssignmentHistory(id, default));
        var history = Assert.IsType<RepairAssignmentHistoryDto>(response.Value);
        history.InstrumentCount.Should().Be(2);
        history.Events.Should().ContainSingle(e => e.Action == "Owner phân công đơn sửa chữa");
        var decision = history.Events.Should().ContainSingle(e => e.Action == "Owner giao lại đơn sửa chữa").Subject;
        decision.Actor.Should().Be("Quản lý kho");
        decision.Note.Should().Contain("KTV 7").And.Contain("KTV 8");
        var start = history.Events.Should().ContainSingle(e => e.Action == "Bắt đầu sửa chữa").Subject;
        start.Actor.Should().Be("KTV 7");
        start.InstrumentLabel.Should().Contain("U3");
    }

    [Fact]
    public async Task UnassigningKeepsOpenProgressAndCompletedWorkAndAllowsAssignmentLater()
    {
        await Seed();
        var assignment = await AssignTwo();
        var id = assignment.RepairAssignmentId;
        var open = assignment.Items.First().RepairOrder;
        var openId = open.RepairOrderId;
        var finished = assignment.Items.Last().RepairOrder;
        finished.Status = "COMPLETED";
        open.Status = "INSPECTING";
        open.IsMaterialsIssued = true;
        assignment.Deadline = DateTime.UtcNow.AddMinutes(-1);
        await db.SaveChangesAsync();

        Assert.IsType<OkObjectResult>(await Owner.ResolveOverdue(id, new("unassign", null, null), default));
        Assert.IsType<ForbidResult>(await Tech().GetById(openId, default));
        Assert.IsType<ForbidResult>(await Tech().RequestOverdue(id, new("Xin gia hạn"), default));
        Assert.IsType<ConflictObjectResult>(await Owner.ResolveOverdue(id, new("unassign", null, null), default));
        var repository = new RepairOrderRepository(db);
        var unassigned = RepairMappings.ToOrderDto((await repository.GetByIdAsync(openId))!);
        unassigned.IsUnassigned.Should().BeTrue();
        unassigned.TechnicianName.Should().BeEmpty();
        unassigned.Status.Should().Be("INSPECTING");
        unassigned.IsMaterialsIssued.Should().BeTrue();
        var oldWork = await repository.GetAllAsync(technicianId: 7);
        oldWork.Should().ContainSingle().Which.RepairOrderId.Should().Be(finished.RepairOrderId);

        Assert.IsType<OkObjectResult>(await Owner.ResolveOverdue(id, new("reassign", DateTimeOffset.UtcNow.AddHours(2), 7), default));
        (await repository.GetAllAsync(technicianId: 7)).Should().HaveCount(2);
        var history = await new RepairHistoryReader(db).ReadAssignment(id, default);
        history!.Events.Should().ContainSingle(e => e.Action == "Owner hủy phân công KTV");
        history.Events.Should().ContainSingle(e => e.Action == "Owner phân công KTV");
    }

    [Fact]
    public async Task AssignmentHistoryMergesInitialAssignmentsFromBeforeAssignmentAuditing()
    {
        await Seed();
        var assignment = await AssignTwo();
        db.BusinessAuditEntries.RemoveRange(await db.BusinessAuditEntries
            .Where(entry => entry.Action == "RepairDeadlineCreated")
            .ToListAsync());
        var orders = assignment.Items.Select(item => item.RepairOrder).ToArray();
        foreach (var order in orders)
            order.StartDate = order.CreatedAt.AddMinutes(10);
        await db.SaveChangesAsync();

        var reader = new RepairHistoryReader(db);
        var history = await reader.ReadAssignment(assignment.RepairAssignmentId, default);
        history!.InstrumentCount.Should().Be(2);
        var initial = history.Events.Should().ContainSingle(entry => entry.Action == "Giao sửa chữa").Subject;
        initial.InstrumentLabel.Should().Be("U3 · I-1, U3 · I-2");
        initial.Actor.Should().Be("KTV 7");
        initial.Reference.Should().Be($"SC-{assignment.RepairAssignmentId}");
        initial.Note.Should().Be("Kiểm tra");
        history.Events.Count(entry => entry.Action == "Bắt đầu sửa chữa").Should().Be(2);

        var itemHistory = await reader.Read(orders[0].RepairOrderId, default);
        itemHistory!.Events.Should().ContainSingle(entry => entry.Action == "Giao sửa chữa"
            && entry.Reference == $"Phiếu sửa chữa #{orders[0].RepairOrderId}");
    }

    public void Dispose() => db.Dispose();
}
