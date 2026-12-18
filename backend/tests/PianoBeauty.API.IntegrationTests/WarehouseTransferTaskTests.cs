using PianoBeauty.Infrastructure.Persistence.Repositories;
using System.Security.Claims;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using PianoBeauty.API.Controllers;
using PianoBeauty.API.Services;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.IntegrationTests;

public sealed class WarehouseTransferTaskTests : IDisposable
{
    private readonly string root = Path.Combine(Path.GetTempPath(), "pb-transfer-tests-" + Guid.NewGuid());
    private readonly PianoBeautyDbContext db = new(new DbContextOptionsBuilder<PianoBeautyDbContext>()
        .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
    private WarehouseTransferTaskStore Store() => new(db, new TestEnvironment { ContentRootPath = root });
    private WarehouseTransferTasksController Controller(long id, string role)
    {
        var controller = new WarehouseTransferTasksController(ControllerTestSender.Create(db, new Actor(id), Store()));
        controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext
            {
                User = new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.Role, role)], "test"))
            }
        };
        return controller;
    }
    private async Task Seed()
    {
        var role = new Role { RoleId = 2, RoleCode = "WAREHOUSE_STAFF", RoleName = "Warehouse Staff" };
        db.Users.AddRange(
            new User { UserId = 1, Username = "owner", FullName = "Owner", PasswordHash = "test", RoleId = 1, IsActive = true },
            new User { UserId = 7, Username = "actual-staff", FullName = "Actual staff", PasswordHash = "test", Role = role, IsActive = true });
        db.WarehouseLocations.AddRange(new WarehouseLocation { LocationId = 11, LocationCode = "OLD", IsActive = true },
            new WarehouseLocation { LocationId = 21, LocationCode = "TL", IsActive = true });
        db.Instruments.Add(new Instrument
        {
            InstrumentId = 20,
            InventoryNumber = "INS-20",
            ModelId = 1,
            Model = new InstrumentModel
            {
                ModelId = 1,
                ModelName = "U3",
                BrandId = 1,
                Brand = new Brand { BrandId = 1, BrandName = "Yamaha" }
            },
            Condition = "Used",
            Status = "Out-for-repair",
            LocationId = 11
        });
        await db.SaveChangesAsync();
    }
    private static List<WarehouseTransferTask> Tasks(IActionResult result) =>
        Assert.IsType<List<WarehouseTransferTask>>(Assert.IsType<OkObjectResult>(result).Value);

    [Fact]
    public async Task Assignment_PersistsAcrossSessions_UsesRealAssignee_AndKeepsLocation()
    {
        await Seed();
        var result = await Controller(1, "BUSINESS_OWNER").Assign(new(20, 21, 7, "Move"), default);
        var assigned = Assert.IsType<WarehouseTransferTask>(Assert.IsType<OkObjectResult>(result).Value);
        assigned.AssignedStaffUsername.Should().Be("actual-staff");
        assigned.Status.Should().Be("Pending");
        (await db.Instruments.FindAsync(20L))!.LocationId.Should().Be(11);
        Tasks(await Controller(7, "WAREHOUSE_STAFF").GetAll()).Should().ContainSingle(t => t.TaskId == assigned.TaskId);
        Tasks(await Controller(8, "WAREHOUSE_STAFF").GetAll()).Should().BeEmpty();
        Tasks(await Controller(1, "BUSINESS_OWNER").GetAll()).Should().ContainSingle();
    }

    [Fact]
    public async Task Assignment_RejectsMissingOrInactiveStaff_AndNoTaskIsPublished()
    {
        await Seed();
        var result = await Controller(1, "BUSINESS_OWNER").Assign(new(20, 21, 999, null), default);
        Assert.IsType<ObjectResult>(result).StatusCode.Should().Be(400);
        Tasks(await Controller(1, "BUSINESS_OWNER").GetAll()).Should().BeEmpty();
    }

    [Fact]
    public async Task AnotherStaffOrOwner_CannotConfirmTask()
    {
        await Seed();
        var result = await Controller(1, "BUSINESS_OWNER").Assign(new(20, 21, 7, null), default);
        var assigned = (WarehouseTransferTask)((OkObjectResult)result).Value!;
        Assert.IsType<ForbidResult>(await Controller(8, "WAREHOUSE_STAFF").Complete(assigned.TaskId, new(null), default));
        Assert.IsType<ForbidResult>(await Controller(1, "BUSINESS_OWNER").Complete(assigned.TaskId, new(null), default));
        Tasks(await Controller(7, "WAREHOUSE_STAFF").GetAll()).Single().Status.Should().Be("Pending");
    }

    private async Task SeedArrangement()
    {
        await Seed();
        var first = (await db.WarehouseLocations.FindAsync(11L))!;
        first.Zone = "Room A";
        first.Aisle = "Row 1";
        first.Rack = "1";
        db.WarehouseLocations.AddRange(
            new WarehouseLocation { LocationId = 12, LocationCode = "A-2", Zone = "Room A", Aisle = "Row 1", Rack = "2", IsActive = true },
            new WarehouseLocation { LocationId = 13, LocationCode = "A-3", Zone = "Room A", Aisle = "Row 1", Rack = "3", IsActive = true },
            new WarehouseLocation { LocationId = 14, LocationCode = "B-1", Zone = "Room A", Aisle = "Row 2", Rack = "1", IsActive = true },
            new WarehouseLocation { LocationId = 15, LocationCode = "A-4", Zone = "Room A", Aisle = "Row 1", Rack = "4", IsActive = true });
        db.Instruments.Add(new Instrument
        {
            InstrumentId = 30,
            InventoryNumber = "INS-30",
            ModelId = 1,
            Condition = "Used",
            Status = "Available",
            LocationId = 12
        });
        await db.SaveChangesAsync();
    }

    [Fact]
    public async Task ManagerAssignsSwap_OnlyAssigneeCanComplete_BothMovesCommitOnce()
    {
        await SeedArrangement();
        var manager = Controller(1, "MANAGER");
        var input = new PianoBeauty.Application.Features.WarehouseTransferTasks.ArrangementAssignment(
            Guid.NewGuid(),
            "MANUAL",
            7,
            DateTimeOffset.UtcNow.AddHours(2),
                [new(20, 11, 12), new(30, 12, 11)]);
        var task = Assert.IsType<WarehouseTransferTask>(Assert.IsType<OkObjectResult>(await manager.AssignArrangement(input, default)).Value);
        var retry = Assert.IsType<WarehouseTransferTask>(Assert.IsType<OkObjectResult>(await manager.AssignArrangement(input, default)).Value);
        retry.TaskId.Should().Be(task.TaskId);
        task.Deadline.Should().Be(input.Deadline);
        task.Moves.Should().HaveCount(2);
        (await db.Instruments.FindAsync(20L))!.LocationId.Should().Be(11);
        (await db.Instruments.FindAsync(30L))!.LocationId.Should().Be(12);
        Tasks(await Controller(7, "WAREHOUSE_STAFF").GetAll()).Should().ContainSingle(item => item.TaskId == task.TaskId);
        Tasks(await Controller(8, "WAREHOUSE_STAFF").GetAll()).Should().BeEmpty();
        Assert.IsType<ForbidResult>(await Controller(8, "WAREHOUSE_STAFF").Complete(task.TaskId, new(null), default));
        var staff = Controller(7, "WAREHOUSE_STAFF");
        Assert.IsType<OkObjectResult>(await staff.Complete(task.TaskId, new("Done"), default));
        Assert.IsType<OkObjectResult>(await staff.Complete(task.TaskId, new(null), default));
        (await db.Instruments.FindAsync(20L))!.LocationId.Should().Be(12);
        (await db.Instruments.FindAsync(30L))!.LocationId.Should().Be(11);
        (await db.InventoryTransactions.CountAsync()).Should().Be(4);
        (await db.Instruments.FindAsync(20L))!.Status.Should().Be("Out-for-repair");
    }

    [Fact]
    public async Task OutdatedArrangement_RejectsCompletionWithoutPartialMoves_AndCanBeCancelled()
    {
        await SeedArrangement();
        var manager = Controller(1, "WAREHOUSE_MANAGER");
        var plan = new PianoBeauty.Application.Features.WarehouseTransferTasks.ArrangementAssignment(
            Guid.NewGuid(),
            "SMART",
            7,
            DateTimeOffset.UtcNow.AddHours(2),
                [new(20, 11, 13), new(30, 12, 15)]);
        Assert.IsType<ForbidResult>(await Controller(7, "WAREHOUSE_STAFF").AssignArrangement(plan, default));
        Assert.IsType<ObjectResult>(await manager.AssignArrangement(plan with
        {
            Deadline = DateTimeOffset.UtcNow.AddMinutes(-1)
        }, default)).StatusCode.Should().Be(400);
        Assert.IsType<ObjectResult>(await manager.AssignArrangement(plan with
        {
            Moves = [new(20, 11, 14)]
        }, default)).StatusCode.Should().Be(409);
        var task = Assert.IsType<WarehouseTransferTask>(Assert.IsType<OkObjectResult>(await manager.AssignArrangement(plan, default)).Value);
        Assert.IsType<ObjectResult>(await manager.AssignArrangement(plan with
        {
            RequestId = Guid.NewGuid(),
            Moves = [new(30, 12, 13)]
        }, default)).StatusCode.Should().Be(409);

        db.Instruments.Add(new Instrument
        {
            InstrumentId = 40,
            InventoryNumber = "INS-40",
            ModelId = 1,
            Condition = "New",
            Status = "Available",
            LocationId = 15
        });
        await db.SaveChangesAsync();
        var conflicting = await Controller(7, "WAREHOUSE_STAFF").Complete(task.TaskId, new(null), default);
        Assert.IsType<ObjectResult>(conflicting).StatusCode.Should().Be(409);
        (await db.Instruments.FindAsync(20L))!.LocationId.Should().Be(11);
        (await db.Instruments.FindAsync(30L))!.LocationId.Should().Be(12);
        (await db.Instruments.FindAsync(40L))!.LocationId.Should().Be(15);
        (await db.InventoryTransactions.CountAsync()).Should().Be(0);
        Assert.IsType<OkObjectResult>(await manager.Cancel(task.TaskId, default));
        Tasks(await manager.GetAll()).Single().Status.Should().Be("Cancelled");
    }

    public void Dispose()
    {
        db.Dispose();
        if (Directory.Exists(root))
            Directory.Delete(root, true);
    }
    private sealed class Actor(long id) : ICurrentUserService
    {
        public long? UserId => id; public bool IsAuthenticated => true;
    }
    private sealed class TestEnvironment : IWebHostEnvironment
    {
        public string EnvironmentName { get; set; } = "Test";
        public string ApplicationName { get; set; } = "Test";
        public string ContentRootPath { get; set; } = "";
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
        public string WebRootPath { get; set; } = "";
        public IFileProvider WebRootFileProvider { get; set; } = new NullFileProvider();
    }
}
