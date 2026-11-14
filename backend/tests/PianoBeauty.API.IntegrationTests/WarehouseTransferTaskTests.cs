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
        var controller = new WarehouseTransferTasksController(Store(), db, new Actor(id), null!);
        controller.ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext
        { User = new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.Role, role)], "test")) } };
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
        db.Instruments.Add(new Instrument { InstrumentId = 20, InventoryNumber = "INS-20", ModelId = 1,
            Model = new InstrumentModel { ModelId = 1, ModelName = "U3", BrandId = 1,
                Brand = new Brand { BrandId = 1, BrandName = "Yamaha" } },
            Condition = "Used", Status = "Out-for-repair", LocationId = 11 });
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

    public void Dispose() { db.Dispose(); if (Directory.Exists(root)) Directory.Delete(root, true); }
    private sealed class Actor(long id) : ICurrentUserService { public long? UserId => id; public bool IsAuthenticated => true; }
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
