using System.Security.Claims;
using System.Text.Json.Nodes;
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

public sealed class InventoryAuditTasksTests : IDisposable
{
    private readonly string root = Path.Combine(Path.GetTempPath(), "pb-audit-tests-" + Guid.NewGuid());
    private readonly PianoBeautyDbContext db = new(new DbContextOptionsBuilder<PianoBeautyDbContext>()
        .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
    private InventoryAuditTasksController Controller(long id, string role)
    {
        var controller = new InventoryAuditTasksController(new InventoryAuditStore(db), db, new Actor(id));
        controller.ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext
        { User = new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.Role, role)], "test")) } };
        return controller;
    }
    private async Task Seed()
    {
        var staffRole = new Role { RoleId = 2, RoleCode = "WAREHOUSE_STAFF", RoleName = "Warehouse Staff" };
        db.Users.AddRange(
            new User { UserId = 1, Username = "owner", FullName = "Owner", PasswordHash = "test", RoleId = 1, IsActive = true },
            new User { UserId = 7, Username = "staff7", FullName = "Staff", PasswordHash = "test", Role = staffRole, IsActive = true },
            new User { UserId = 8, Username = "staff8", FullName = "Staff", PasswordHash = "test", Role = staffRole, IsActive = true });
        db.WarehouseLocations.Add(new WarehouseLocation { LocationId = 21, LocationCode = "A1-01", IsActive = true });
        await db.SaveChangesAsync();
    }
    private static JsonObject Input() => JsonNode.Parse("""
        {"staffId":"7","staffName":"Forged","deadline":"2026-10-30","title":"Kiểm kê A1",
         "selectedLocations":[{"locationId":21,"locationCode":"A1-01"}],
         "items":[{"type":"INSTRUMENT","instrumentId":20,"modelName":"U3","serialNumber":"123","condition":"New","locationId":21}]}
        """)!.AsObject();
    private static JsonObject Task(IActionResult result) => Assert.IsType<JsonObject>(Assert.IsType<OkObjectResult>(result).Value);
    private static JsonObject Data(IActionResult result) => JsonSerializerNode(Assert.IsType<OkObjectResult>(result).Value);
    private static JsonObject JsonSerializerNode(object? value) => System.Text.Json.JsonSerializer.SerializeToNode(value, new System.Text.Json.JsonSerializerOptions(System.Text.Json.JsonSerializerDefaults.Web))!.AsObject();
    private async Task<string> Assign()
    {
        await Seed();
        return Task(await Controller(1, "BUSINESS_OWNER").Create(Input(), default))["id"]!.ToString();
    }

    [Fact]
    public async Task Assignment_PersistsAcrossSessions_AndIsOnlyVisibleToAssignee()
    {
        var id = await Assign();
        var assigned = Data(await Controller(7, "WAREHOUSE_STAFF").GetAll())["tasks"]!.AsArray().Single()!;
        assigned["id"]!.ToString().Should().Be(id);
        assigned["staffName"]!.ToString().Should().Be("Staff");
        assigned["staffUsername"]!.ToString().Should().Be("staff7");
        assigned["status"]!.ToString().Should().Be("pending");
        Data(await Controller(8, "WAREHOUSE_STAFF").GetAll())["tasks"]!.AsArray().Should().BeEmpty();
        Data(await Controller(1, "BUSINESS_OWNER").GetAll())["tasks"]!.AsArray().Should().ContainSingle();
    }

    [Fact]
    public async Task StaffCannotAssignOrChangeSomeoneElsesTask()
    {
        var id = await Assign();
        Assert.IsType<ForbidResult>(await Controller(7, "WAREHOUSE_STAFF").Create(Input(), default));
        Assert.IsType<ForbidResult>(await Controller(8, "WAREHOUSE_STAFF").Update(id, new() { ["status"] = "in_progress" }));
        Assert.IsType<ForbidResult>(await Controller(8, "WAREHOUSE_STAFF").Submit(id, new()));
        Assert.IsType<ForbidResult>(await Controller(7, "WAREHOUSE_STAFF").Delete(id));
    }

    [Fact]
    public async Task InvalidAssignmentPublishesNothing()
    {
        await Seed();
        var input = Input(); input["staffId"] = 999;
        Assert.IsType<ObjectResult>(await Controller(1, "BUSINESS_OWNER").Create(input, default)).StatusCode.Should().Be(400);
        input = Input(); input["selectedLocations"] = new JsonArray(new JsonObject { ["locationId"] = 999 });
        Assert.IsType<ObjectResult>(await Controller(1, "BUSINESS_OWNER").Create(input, default)).StatusCode.Should().Be(400);
        Data(await Controller(1, "BUSINESS_OWNER").GetAll())["tasks"]!.AsArray().Should().BeEmpty();
    }

    [Fact]
    public async Task StaffCanStartAndSubmit_OwnerCanReview_WithoutChangingStockOnAssignment()
    {
        var id = await Assign();
        Task(await Controller(7, "WAREHOUSE_STAFF").Update(id, new() { ["status"] = "in_progress" }))["status"]!.ToString().Should().Be("in_progress");
        var report = Task(await Controller(7, "WAREHOUSE_STAFF").Submit(id, JsonNode.Parse("""
            {"instrumentResults":{"20":{"conditionStatus":"damaged","note":"Hỏng phím"}},"findings":{"lostCount":999}}
            """)!.AsObject()));
        report["findings"]!["damagedCount"]!.GetValue<int>().Should().Be(1);
        report["findings"]!["lostCount"]!.GetValue<int>().Should().Be(0);
        Data(await Controller(1, "BUSINESS_OWNER").GetAll())["reports"]!.AsArray().Should().ContainSingle();
        Data(await Controller(8, "WAREHOUSE_STAFF").GetAll())["reports"]!.AsArray().Should().BeEmpty();
        Assert.IsType<ObjectResult>(await Controller(7, "WAREHOUSE_STAFF").Update(id, new() { ["status"] = "approved" })).StatusCode.Should().Be(409);
        Task(await Controller(1, "BUSINESS_OWNER").Update(id, new() { ["status"] = "approved", ["approvedAt"] = "2026-10-30T00:00:00Z" }))["status"]!.ToString().Should().Be("approved");
    }

    [Fact]
    public async Task RecheckAndResubmissionAreShared_CompletedTaskCannotBeReopened()
    {
        var id = await Assign();
        var input = JsonNode.Parse("""{"instrumentResults":{"20":{"conditionStatus":"normal"}}}""")!.AsObject();
        await Controller(7, "WAREHOUSE_STAFF").Submit(id, input);
        await Controller(1, "BUSINESS_OWNER").Update(id, new() { ["status"] = "rejected", ["rejectionReason"] = "Kiểm lại" });
        Task(await Controller(7, "WAREHOUSE_STAFF").Update(id, new() { ["status"] = "in_progress" }))["status"]!.ToString().Should().Be("in_progress");
        await Controller(7, "WAREHOUSE_STAFF").Submit(id, input);
        Data(await Controller(1, "BUSINESS_OWNER").GetAll())["reports"]!.AsArray().Should().ContainSingle();
        await Controller(1, "BUSINESS_OWNER").Update(id, new() { ["status"] = "approved" });
        Assert.IsType<ObjectResult>(await Controller(7, "WAREHOUSE_STAFF").Submit(id, input)).StatusCode.Should().Be(409);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ApprovalCommitsStockBeforeCompletingTask_AndRejectsChangedStock(bool stockMoved)
    {
        await Seed();
        db.SpareParts.Add(new SparePart { SparePartId = 1, PartCode = "P1", PartName = "Part", Unit = "Cái", StockQuantity = 44 });
        db.SparePartLots.Add(new SparePartLot { SparePartLotId = 1, SparePartId = 1, LocationId = 21,
            ContainerName = "BOX-1", ReceivedQuantity = 44, RemainingQuantity = 44 });
        await db.SaveChangesAsync();
        var input = Input();
        input["items"] = JsonNode.Parse("""[{"type":"SPARE_PART_CONTAINER","containerId":"LOT-1","sparePartId":1,"locationId":21,"expectedQuantity":44}]""");
        var owner = Controller(1, "BUSINESS_OWNER");
        var id = Task(await owner.Create(input, default))["id"]!.ToString();
        await Controller(7, "WAREHOUSE_STAFF").Submit(id, JsonNode.Parse("""{"containerResults":{"LOT-1":{"actualQuantity":33,"status":"shortage"}}}""")!.AsObject());
        if (stockMoved)
        {
            (await db.SparePartLots.SingleAsync()).RemainingQuantity = 43;
            (await db.SpareParts.SingleAsync()).StockQuantity = 43;
            await db.SaveChangesAsync();
        }
        var response = await owner.Update(id, new() { ["status"] = "approved" });
        var saved = Data(await owner.GetAll())["tasks"]!.AsArray().Single()!;
        if (stockMoved)
        {
            Assert.IsType<ObjectResult>(response).StatusCode.Should().Be(409);
            saved["status"]!.ToString().Should().Be("submitted");
            (await db.SparePartLots.SingleAsync()).RemainingQuantity.Should().Be(43);
            (await db.InventoryAuditStockApplications.CountAsync()).Should().Be(0);
        }
        else
        {
            Task(response)["status"]!.ToString().Should().Be("approved");
            saved["stockAppliedAt"].Should().NotBeNull();
            (await db.SparePartLots.SingleAsync()).RemainingQuantity.Should().Be(33);
            (await db.SpareParts.SingleAsync()).StockQuantity.Should().Be(33);
            (await db.InventoryAuditStockApplications.CountAsync()).Should().Be(1);
        }
    }

    [Fact]
    public async Task LegacyImportIsIdempotentAndDoesNotOverwriteSharedProgress()
    {
        await Seed();
        var task = Input(); task["id"] = "KK-LEGACY"; task["createdById"] = 1; task["status"] = "pending";
        var input = new InventoryAuditTasksController.LegacyData([task], []);
        await Controller(1, "BUSINESS_OWNER").Import(input, default);
        await Controller(7, "WAREHOUSE_STAFF").Update("KK-LEGACY", new() { ["status"] = "in_progress" });
        await Controller(1, "BUSINESS_OWNER").Import(input, default);
        var tasks = Data(await Controller(7, "WAREHOUSE_STAFF").GetAll())["tasks"]!.AsArray();
        tasks.Should().ContainSingle();
        tasks[0]!["status"]!.ToString().Should().Be("in_progress");
    }

    [Fact]
    public async Task RecheckPreservesReportSnapshotAndServerAuthoredTimeline()
    {
        var id = await Assign();
        var staff = Controller(7, "WAREHOUSE_STAFF");
        var owner = Controller(1, "BUSINESS_OWNER");
        await staff.Update(id, new() { ["status"] = "in_progress" });
        var first = Task(await staff.Submit(id, JsonNode.Parse("""
            {"instrumentResults":{"20":{"conditionStatus":"lost","note":"Không tìm thấy"}},"generalNote":"Lần đầu"}
            """)!.AsObject()));
        await owner.Update(id, new() { ["status"] = "rejected", ["rejectionReason"] = "Kiểm tra vị trí bên cạnh" });
        var second = Task(await staff.Submit(id, JsonNode.Parse("""
            {"instrumentResults":{"20":{"conditionStatus":"normal","note":"Đã tìm thấy"}},
             "previousReports":[{"id":"forged"}],"review":{"status":"approved"},"items":[]}
            """)!.AsObject()));
        var prior = second["previousReports"]!.AsArray().Single()!;
        prior["id"]!.ToString().Should().Be(first["id"]!.ToString());
        prior["instrumentResults"]!["20"]!["conditionStatus"]!.ToString().Should().Be("lost");
        prior["review"]!["note"]!.ToString().Should().Be("Kiểm tra vị trí bên cạnh");
        prior["items"]!.AsArray().Should().ContainSingle();
        second["items"]!.AsArray().Should().ContainSingle();
        second["review"].Should().BeNull();
        second["submittedById"]!.GetValue<long>().Should().Be(7);
        var task = Data(await owner.GetAll())["tasks"]!.AsArray().Single()!;
        task["history"]!.AsArray().Select(e => e!["action"]!.ToString()).Should()
            .Equal("assigned", "in_progress", "submitted", "rejected", "submitted");
        await owner.Update(id, new() { ["status"] = "approved", ["managerNotes"] = "Đã đối chiếu" });
        var saved = Data(await owner.GetAll())["reports"]!.AsArray().Single()!;
        saved["review"]!["status"]!.ToString().Should().Be("approved");
        saved["previousReports"]![0]!["review"]!["status"]!.ToString().Should().Be("rejected");
    }

    [Fact]
    public async Task ItemHistoryIsOwnerOnlyAndScopedToTheTaskItem()
    {
        var id = await Assign();
        db.InventoryTransactions.AddRange(
            new InventoryTransaction { InventoryTransactionId = 1, InstrumentId = 20, TransactionType = "TransferIn",
                PerformedBy = 7, TransactionDate = DateTime.UtcNow, ToLocationId = 21, Notes = "Đúng đàn" },
            new InventoryTransaction { InventoryTransactionId = 2, InstrumentId = 999, TransactionType = "Inbound",
                PerformedBy = 7, TransactionDate = DateTime.UtcNow, Notes = "Khác đàn" });
        await db.SaveChangesAsync();
        Assert.IsType<ForbidResult>(await Controller(7, "WAREHOUSE_STAFF").ItemHistory(id, "INSTRUMENT:20", default));
        Assert.IsType<NotFoundResult>(await Controller(1, "BUSINESS_OWNER").ItemHistory(id, "INSTRUMENT:999", default));
        var result = Data(await Controller(1, "BUSINESS_OWNER").ItemHistory(id, "INSTRUMENT:20", default));
        var entry = result["events"]!.AsArray().Single()!;
        entry["note"]!.ToString().Should().Be("Đúng đàn");
        entry["actor"]!.ToString().Should().Be("Staff");
    }

    [Fact]
    public async Task ContainerHistoryDoesNotMixDifferentBoxesOfTheSamePart()
    {
        db.SparePartLots.AddRange(
            new SparePartLot { SparePartLotId = 1, SparePartId = 99, ContainerName = "BOX-A", ReceivedQuantity = 12, ReceivedAt = DateTime.UtcNow },
            new SparePartLot { SparePartLotId = 2, SparePartId = 99, ContainerName = "BOX-B", ReceivedQuantity = 20, ReceivedAt = DateTime.UtcNow });
        await db.SaveChangesAsync();
        var history = await new InventoryAuditItemHistory(db).Read(new JsonObject
        {
            ["type"] = "SPARE_PART_CONTAINER", ["containerId"] = "LOT-1", ["sparePartId"] = 99
        }, default);
        history.Events.Should().ContainSingle();
        history.Events[0].Quantity.Should().Be(12);
        history.Events[0].Reference.Should().Be("BOX-A");
    }

    [Fact]
    public async Task StaffCannotReplaceAssigneeOrOriginalSnapshot()
    {
        var id = await Assign();
        var task = Task(await Controller(7, "WAREHOUSE_STAFF").Update(id, new()
        {
            ["staffId"] = 8,
            ["items"] = new JsonArray(new JsonObject { ["type"] = "INSTRUMENT", ["instrumentId"] = 999, ["locationId"] = 21 })
        }));
        task["staffId"]!.GetValue<long>().Should().Be(7);
        task["items"]!.AsArray().Should().ContainSingle();
        task["items"]![0]!["instrumentId"]!.GetValue<int>().Should().Be(20);
    }

    [Fact]
    public async Task ImportKeepsHistoryForInactiveStaff_WhileNewAssignmentIsRejected()
    {
        await Seed();
        (await db.Users.FindAsync(7L))!.IsActive = false;
        await db.SaveChangesAsync();
        Assert.IsType<ObjectResult>(await Controller(1, "BUSINESS_OWNER").Create(Input(), default)).StatusCode.Should().Be(400);
        var old = Input(); old["id"] = "KK-HISTORY"; old["createdById"] = 1; old["status"] = "approved";
        await Controller(1, "BUSINESS_OWNER").Import(new([old], []), default);
        var tasks = Data(await Controller(1, "BUSINESS_OWNER").GetAll())["tasks"]!.AsArray();
        tasks.Should().ContainSingle();
        tasks[0]!["status"]!.ToString().Should().Be("approved");
    }

    [Fact]
    public async Task TasksAndReportsAreStoredInDatabaseRows()
    {
        var id = await Assign();
        var report = JsonNode.Parse("""{"instrumentResults":{"20":{"conditionStatus":"normal"}}}""")!.AsObject();
        await Controller(7, "WAREHOUSE_STAFF").Submit(id, report);
        db.ChangeTracker.Clear();
        var row = await db.InventoryAuditTasks.SingleAsync();
        row.TaskId.Should().Be(id);
        row.StaffId.Should().Be(7);
        row.CreatedById.Should().Be(1);
        row.Status.Should().Be("submitted");
        JsonNode.Parse(row.ReportsJson)!.AsArray().Should().ContainSingle();
        Data(await Controller(1, "BUSINESS_OWNER").GetAll())["reports"]!.AsArray().Should().ContainSingle();
    }

    [Fact]
    public async Task EmptyDatabaseDoesNotReloadLegacyJsonFile()
    {
        await Assign();
        Directory.CreateDirectory(Path.Combine(root, "App_Data"));
        await File.WriteAllTextAsync(Path.Combine(root, "App_Data", "inventory-audit.json"),
            """{"tasks":[{"id":"STALE-FILE","staffId":7,"createdById":1}],"reports":[]}""");
        db.InventoryAuditTasks.RemoveRange(db.InventoryAuditTasks);
        await db.SaveChangesAsync();
        Data(await Controller(1, "BUSINESS_OWNER").GetAll())["tasks"]!.AsArray().Should().BeEmpty();
        (await db.Users.CountAsync()).Should().Be(3);
    }

    public void Dispose() { db.Dispose(); if (Directory.Exists(root)) Directory.Delete(root, true); }
    private sealed class Actor(long id) : ICurrentUserService { public long? UserId => id; public bool IsAuthenticated => true; }
    private sealed class Environment : IWebHostEnvironment
    {
        public string EnvironmentName { get; set; } = "Test";
        public string ApplicationName { get; set; } = "Test";
        public string ContentRootPath { get; set; } = "";
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
        public string WebRootPath { get; set; } = "";
        public IFileProvider WebRootFileProvider { get; set; } = new NullFileProvider();
    }
}
