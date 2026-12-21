using PianoBeauty.Infrastructure.Persistence.Repositories;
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
using PianoBeauty.Application.Features.Inventory.DTOs;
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
        var controller = InventoryAuditControllerFactory.Create(db, new Actor(id));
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
        var staffRole = new Role { RoleId = 2, RoleCode = "WAREHOUSE_STAFF", RoleName = "Warehouse Staff" };
        db.Users.AddRange(
            new User { UserId = 1, Username = "owner", FullName = "Owner", PasswordHash = "test", RoleId = 1, IsActive = true },
            new User { UserId = 7, Username = "staff7", FullName = "Staff", PasswordHash = "test", Role = staffRole, IsActive = true },
            new User { UserId = 8, Username = "staff8", FullName = "Staff", PasswordHash = "test", Role = staffRole, IsActive = true });
        db.WarehouseLocations.Add(new WarehouseLocation { LocationId = 21, LocationCode = "A1-01", IsActive = true });
        await db.SaveChangesAsync();
    }
    private static JsonObject Input()
    {
        var input = JsonNode.Parse("""
        {"staffId":"7","staffName":"Forged","title":"Kiểm kê A1",
         "selectedLocations":[{"locationId":21,"locationCode":"A1-01"}],
         "items":[{"type":"INSTRUMENT","instrumentId":20,"modelName":"U3","serialNumber":"123","condition":"New","locationId":21}]}
        """)!.AsObject();
        input["deadline"] = DateTimeOffset.UtcNow.AddDays(1).ToString("O");
        return input;
    }

    [Theory]
    [InlineData("Reserved")]
    [InlineData("Dispatching")]
    public async Task AssignmentExcludesOutboundPianosUntilReleased(string status)
    {
        await Seed();
        var piano = new Instrument { InstrumentId = 20, LocationId = 21, InventoryNumber = "INS-20", Status = status, Condition = "Used" };
        db.Instruments.Add(piano);
        await db.SaveChangesAsync();
        var owner = Controller(1, "BUSINESS_OWNER");
        Assert.IsType<ObjectResult>(await owner.Create(Input(), default)).StatusCode.Should().Be(409);
        var stale = Input();
        stale["items"] = new JsonArray();
        Assert.IsType<ObjectResult>(await owner.Create(stale, default)).StatusCode.Should().Be(409);
        piano.Status = "Available";
        await db.SaveChangesAsync();
        Task(await owner.Create(Input(), default))["itemCount"]!.GetValue<int>().Should().Be(1);
    }
    private static JsonObject Task(IActionResult result) => Assert.IsType<JsonObject>(Assert.IsType<OkObjectResult>(result).Value);
    private static JsonObject Data(IActionResult result) => JsonSerializerNode(Assert.IsType<OkObjectResult>(result).Value);
    private static JsonObject JsonSerializerNode(object? value) => System.Text.Json.JsonSerializer.SerializeToNode(value, new System.Text.Json.JsonSerializerOptions(System.Text.Json.JsonSerializerDefaults.Web))!.AsObject();
    private async Task<string> Assign()
    {
        await Seed();
        return Task(await Controller(1, "BUSINESS_OWNER").Create(Input(), default))["id"]!.ToString();
    }

    [Fact]
    public async Task Assignment_UsesSequentialCodes()
    {
        await Seed();
        var controller = Controller(1, "BUSINESS_OWNER");

        var first = Task(await controller.Create(Input(), default));
        var second = Task(await controller.Create(Input(), default));

        first["id"]!.ToString().Should().Be("KK-0001");
        second["id"]!.ToString().Should().Be("KK-0002");
        (await db.InventoryAuditTasks.CountAsync()).Should().Be(2);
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
        Assert.IsType<ForbidResult>(await Controller(8, "WAREHOUSE_STAFF").Update(id, new()
        {
            ["status"] = "in_progress"
        }));
        Assert.IsType<ForbidResult>(await Controller(8, "WAREHOUSE_STAFF").Submit(id, new()));
        Assert.IsType<ForbidResult>(await Controller(7, "WAREHOUSE_STAFF").Delete(id));
    }

    [Fact]
    public async Task InvalidAssignmentPublishesNothing()
    {
        await Seed();
        var input = Input();
        input["staffId"] = 999;
        Assert.IsType<ObjectResult>(await Controller(1, "BUSINESS_OWNER").Create(input, default)).StatusCode.Should().Be(400);
        input = Input();
        input["selectedLocations"] = new JsonArray(new JsonObject { ["locationId"] = 999 });
        Assert.IsType<ObjectResult>(await Controller(1, "BUSINESS_OWNER").Create(input, default)).StatusCode.Should().Be(400);
        Data(await Controller(1, "BUSINESS_OWNER").GetAll())["tasks"]!.AsArray().Should().BeEmpty();
    }

    [Fact]
    public async Task StaffCanStartAndSubmit_OwnerCanReview_WithoutChangingStockOnAssignment()
    {
        var id = await Assign();
        Task(await Controller(7, "WAREHOUSE_STAFF").Update(id, new()
        {
            ["status"] = "in_progress"
        }))["status"]!.ToString().Should().Be("in_progress");
        var report = Task(await Controller(7, "WAREHOUSE_STAFF").Submit(id, JsonNode.Parse("""
            {"instrumentResults":{"20":{"conditionStatus":"damaged","note":"Hỏng phím"}},"findings":{"lostCount":999}}
            """)!.AsObject()));
        report["findings"]!["damagedCount"]!.GetValue<int>().Should().Be(1);
        report["findings"]!["lostCount"]!.GetValue<int>().Should().Be(0);
        Data(await Controller(1, "BUSINESS_OWNER").GetAll())["reports"]!.AsArray().Should().ContainSingle();
        Data(await Controller(8, "WAREHOUSE_STAFF").GetAll())["reports"]!.AsArray().Should().BeEmpty();
        Assert.IsType<ObjectResult>(await Controller(7, "WAREHOUSE_STAFF").Update(id, new()
        {
            ["status"] = "approved"
        })).StatusCode.Should().Be(409);
        Task(await Controller(1, "BUSINESS_OWNER").Update(id, new()
        {
            ["status"] = "approved",
            ["approvedAt"] = "2026-10-30T00:00:00Z"
        }))["status"]!.ToString().Should().Be("approved");
    }

    [Fact]
    public async Task RecheckAndResubmissionAreShared_CompletedTaskCannotBeReopened()
    {
        var id = await Assign();
        var input = JsonNode.Parse("""{"instrumentResults":{"20":{"conditionStatus":"normal"}}}""")!.AsObject();
        await Controller(7, "WAREHOUSE_STAFF").Submit(id, input);
        await Controller(1, "BUSINESS_OWNER").Update(id, new()
        {
            ["status"] = "rejected",
            ["rejectionReason"] = "Kiểm lại",
            ["deadline"] = DateTimeOffset.UtcNow.AddHours(1).ToString("O")
        });
        Task(await Controller(7, "WAREHOUSE_STAFF").Update(id, new()
        {
            ["status"] = "in_progress"
        }))["status"]!.ToString().Should().Be("in_progress");
        await Controller(7, "WAREHOUSE_STAFF").Submit(id, input);
        Data(await Controller(1, "BUSINESS_OWNER").GetAll())["reports"]!.AsArray().Should().ContainSingle();
        await Controller(1, "BUSINESS_OWNER").Update(id, new()
        {
            ["status"] = "approved"
        });
        Assert.IsType<ObjectResult>(await Controller(7, "WAREHOUSE_STAFF").Submit(id, input)).StatusCode.Should().Be(409);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ApprovalCommitsStockBeforeCompletingTask_AndRejectsChangedStock(bool stockMoved)
    {
        await Seed();
        db.SpareParts.Add(new SparePart { SparePartId = 1, PartCode = "P1", PartName = "Part", Unit = "Cái", StockQuantity = 44 });
        db.SparePartLots.Add(new SparePartLot
        {
            SparePartLotId = 1,
            SparePartId = 1,
            LocationId = 21,
            ContainerName = "BOX-1",
            ReceivedQuantity = 44,
            RemainingQuantity = 44
        });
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
        var response = await owner.Update(id, new()
        {
            ["status"] = "approved"
        });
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
        var task = Input();
        task["id"] = "KK-LEGACY";
        task["createdById"] = 1;
        task["status"] = "pending";
        var input = new InventoryAuditLegacyDataDto([task], []);
        await Controller(1, "BUSINESS_OWNER").Import(input, default);
        await Controller(7, "WAREHOUSE_STAFF").Update("KK-LEGACY", new()
        {
            ["status"] = "in_progress"
        });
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
        await staff.Update(id, new()
        {
            ["status"] = "in_progress"
        });
        var first = Task(await staff.Submit(id, JsonNode.Parse("""
            {"instrumentResults":{"20":{"conditionStatus":"lost","note":"Không tìm thấy"}},"generalNote":"Lần đầu"}
            """)!.AsObject()));
        await owner.Update(id, new()
        {
            ["status"] = "rejected",
            ["rejectionReason"] = "Kiểm tra vị trí bên cạnh",
            ["deadline"] = DateTimeOffset.UtcNow.AddHours(1).ToString("O")
        });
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
        task["history"]!
            .AsArray()
            .Select(e => e!["action"]!.ToString())
            .Should()
            .Equal("assigned", "in_progress", "submitted", "rejected", "submitted");
        await owner.Update(id, new()
        {
            ["status"] = "approved",
            ["managerNotes"] = "Đã đối chiếu"
        });
        var saved = Data(await owner.GetAll())["reports"]!.AsArray().Single()!;
        saved["review"]!["status"]!.ToString().Should().Be("approved");
        saved["previousReports"]![0]!["review"]!["status"]!.ToString().Should().Be("rejected");
    }

    [Fact]
    public async Task ItemHistoryIsOwnerOnlyAndScopedToTheTaskItem()
    {
        var id = await Assign();
        db.InventoryTransactions.AddRange(
            new InventoryTransaction
            {
                InventoryTransactionId = 1,
                InstrumentId = 20,
                TransactionType = "TransferIn",
                PerformedBy = 7,
                TransactionDate = DateTime.UtcNow,
                ToLocationId = 21,
                Notes = "Đúng đàn"
            },
            new InventoryTransaction
            {
                InventoryTransactionId = 2,
                InstrumentId = 999,
                TransactionType = "Inbound",
                PerformedBy = 7,
                TransactionDate = DateTime.UtcNow,
                Notes = "Khác đàn"
            });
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
            ["type"] = "SPARE_PART_CONTAINER",
            ["containerId"] = "LOT-1",
            ["sparePartId"] = 99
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
        var old = Input();
        old["id"] = "KK-HISTORY";
        old["createdById"] = 1;
        old["status"] = "approved";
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

    [Fact]
    public async Task TimestampDeadlineIsPersistedAndOverdueWithinTheSameDay()
    {
        await Seed();
        var owner = Controller(1, "BUSINESS_OWNER");
        var deadline = DateTimeOffset.UtcNow.AddMinutes(-2);
        var input = Input();
        input["deadline"] = deadline.ToString("O");
        var task = Task(await owner.Create(input, default));
        task["deadline"]!.ToString().Should().Be(deadline.ToString("O"));
        (await db.InventoryAuditTasks.SingleAsync()).Deadline.Should().Be(deadline.UtcDateTime);
        var listed = Data(await owner.GetAll())["tasks"]!.AsArray().Single()!;
        listed["isOverdue"]!.GetValue<bool>().Should().BeTrue();
        listed["status"]!.ToString().Should().Be("pending");
    }

    [Fact]
    public async Task OwnerCanExtendDeadlineByMinutesAndHistoryRetainsTheTime()
    {
        await Seed();
        var owner = Controller(1, "BUSINESS_OWNER");
        var deadline = DateTimeOffset.UtcNow.AddHours(1);
        var input = Input();
        input["deadline"] = deadline.ToString("O");
        var id = Task(await owner.Create(input, default))["id"]!.ToString();
        var extended = deadline.AddMinutes(30);
        var updated = Task(await owner.Update(id, new()
        {
            ["deadline"] = extended.ToString("O"),
            ["extensionReason"] = "Cần thêm thời gian kiểm đếm"
        }));
        DateTimeOffset.Parse(updated["deadline"]!.ToString()).Should().Be(extended);
        (await db.InventoryAuditTasks.SingleAsync()).Deadline.Should().Be(extended.UtcDateTime);
        var entry = updated["deadlineExtensions"]!.AsArray().Single()!;
        DateTimeOffset.Parse(entry["oldDeadline"]!.ToString()).Should().Be(deadline);
        DateTimeOffset.Parse(entry["newDeadline"]!.ToString()).Should().Be(extended);
        var result = await owner.Update(id, new()
        {
            ["deadline"] = deadline.ToString("O"),
            ["extensionReason"] = "Lùi thời hạn"
        });
        Assert.IsType<ObjectResult>(result).StatusCode.Should().Be(400);
        Assert.IsType<ForbidResult>(await Controller(7, "WAREHOUSE_STAFF").Update(id, new()
        {
            ["deadline"] = extended.AddMinutes(30).ToString("O"),
            ["extensionReason"] = "Không được phép"
        }));
    }

    [Fact]
    public async Task OverdueStaffMustRequestExtensionAndWaitForOwnerBeforeSubmitting()
    {
        await Seed();
        var owner = Controller(1, "BUSINESS_OWNER");
        var staff = Controller(7, "WAREHOUSE_STAFF");
        var input = Input();
        input["deadline"] = DateTimeOffset.UtcNow.AddMinutes(-5).ToString("O");
        var id = Task(await owner.Create(input, default))["id"]!.ToString();
        var report = JsonNode.Parse("""{"instrumentResults":{"20":{"conditionStatus":"normal"}}}""")!.AsObject();
        Assert.IsType<ObjectResult>(await staff.Submit(id, report)).StatusCode.Should().Be(409);
        var requested = Task(await staff.RequestExtension(id, new()
        {
            ["reason"] = "  Cần thêm thời gian đối chiếu số lượng  ",
            ["requestedById"] = 999
        }));
        requested["extensionRequest"]!["reason"]!.ToString().Should().Be("Cần thêm thời gian đối chiếu số lượng");
        requested["extensionRequest"]!["requestedById"]!.GetValue<long>().Should().Be(7);
        requested["extensionRequest"]!["requestedBy"]!.ToString().Should().Be("Staff");
        requested["status"]!.ToString().Should().Be("pending");
        var visible = Data(await owner.GetAll())["tasks"]!.AsArray().Single()!;
        visible["extensionRequest"]!["status"]!.ToString().Should().Be("pending");
        Assert.IsType<ObjectResult>(await staff.RequestExtension(id, new()
        {
            ["reason"] = "Gửi lại"
        })).StatusCode.Should().Be(409);
        Assert.IsType<ObjectResult>(await staff.Submit(id, report)).StatusCode.Should().Be(409);
        Data(await owner.GetAll())["reports"]!.AsArray().Should().BeEmpty();
        var extended = Task(await owner.Update(id, new()
        {
            ["deadline"] = DateTimeOffset.UtcNow.AddHours(1).ToString("O"),
            ["extensionReason"] = "Đồng ý gia hạn"
        }));
        extended["extensionRequest"]!["status"]!.ToString().Should().Be("approved");
        extended["deadlineExtensions"]![0]!["request"]!["requestedById"]!.GetValue<long>().Should().Be(7);
        Task(await staff.Submit(id, report))["taskId"]!.ToString().Should().Be(id);
        var saved = Data(await owner.GetAll())["tasks"]!.AsArray().Single()!;
        saved["history"]!
            .AsArray()
            .Select(e => e!["action"]!.ToString())
            .Should()
            .Equal("assigned", "extension_requested", "deadline_extended", "submitted");
    }

    [Fact]
    public async Task ExtensionRequestsRequireAssigneeOverdueTaskAndNonEmptyReason()
    {
        var id = await Assign();
        var staff = Controller(7, "WAREHOUSE_STAFF");
        Assert.IsType<ObjectResult>(await staff.RequestExtension(id, new()
        {
            ["reason"] = "Chưa tới hạn"
        })).StatusCode.Should().Be(409);
        Assert.IsType<ForbidResult>(await Controller(8, "WAREHOUSE_STAFF").RequestExtension(id, new()
        {
            ["reason"] = "Khác nhân viên"
        }));
        Assert.IsType<ForbidResult>(await Controller(1, "BUSINESS_OWNER").RequestExtension(id, new()
        {
            ["reason"] = "Owner"
        }));
        var row = await db.InventoryAuditTasks.SingleAsync();
        var task = JsonNode.Parse(row.TaskJson)!.AsObject();
        task["deadline"] = DateTimeOffset.UtcNow.AddMinutes(-1).ToString("O");
        row.TaskJson = task.ToJsonString();
        await db.SaveChangesAsync();
        foreach (var reason in new[] { "  ", new string('x', 501) })
            Assert.IsType<ObjectResult>(await staff.RequestExtension(id, new()
            {
                ["reason"] = reason
            })).StatusCode.Should().Be(400);
        Data(await Controller(1, "BUSINESS_OWNER").GetAll())["tasks"]![0]!["extensionRequest"].Should().BeNull();
        foreach (var status in new[] { "submitted", "approved", "completed", "cancelled" })
        {
            task["status"] = status;
            row.TaskJson = task.ToJsonString();
            await db.SaveChangesAsync();
            Assert.IsType<ObjectResult>(await staff.RequestExtension(id, new()
            {
                ["reason"] = "Không hợp lệ"
            })).StatusCode.Should().Be(409);
        }
    }

    [Fact]
    public async Task RejectingExtensionAutoSubmitsSavedPartialResultsOnceAndKeepsUncheckedItems()
    {
        await Seed();
        var owner = Controller(1, "BUSINESS_OWNER");
        var staff = Controller(7, "WAREHOUSE_STAFF");
        var input = Input();
        input["deadline"] = DateTimeOffset.UtcNow.AddMinutes(-1).ToString("O");
        input["items"]!.AsArray().Add(new JsonObject { ["type"] = "INSTRUMENT", ["instrumentId"] = 21, ["locationId"] = 21 });
        var id = Task(await owner.Create(input, default))["id"]!.ToString();
        await staff.RequestExtension(id, JsonNode.Parse("""
            {"reason":"Chưa kiểm xong","draft":{"instrumentResults":{"20":{"conditionStatus":"normal","note":"Đã kiểm"}},
             "containerResults":{},"locationSummaries":{},"generalNote":"Đã kiểm một phần", "isPartial":false}}
            """)!.AsObject());
        Assert.IsType<ForbidResult>(await staff.RejectExtension(id));
        var rejected = Data(await owner.RejectExtension(id));
        var report = rejected["report"]!;
        report["isPartial"]!.GetValue<bool>().Should().BeTrue();
        report["instrumentResults"]!["20"]!["conditionStatus"]!.ToString().Should().Be("normal");
        report["instrumentResults"]!["21"].Should().BeNull();
        report["items"]!.AsArray().Should().HaveCount(2);
        report["generalNote"]!.ToString().Should().Be("Đã kiểm một phần");
        report["findings"]!["lostCount"]!.GetValue<int>().Should().Be(0);
        report["submittedById"]!.GetValue<long>().Should().Be(7);
        report["autoSubmittedByOwnerId"]!.GetValue<long>().Should().Be(1);
        rejected["task"]!["status"]!.ToString().Should().Be("submitted");
        rejected["task"]!["extensionRequest"]!["status"]!.ToString().Should().Be("rejected");
        Assert.IsType<ObjectResult>(await owner.RejectExtension(id)).StatusCode.Should().Be(409);
        Assert.IsType<ObjectResult>(await staff.Submit(id, new())).StatusCode.Should().Be(409);
        var state = Data(await owner.GetAll());
        state["reports"]!.AsArray().Should().ContainSingle();
        state["tasks"]![0]!["history"]!
            .AsArray()
            .Select(e => e!["action"]!.ToString())
            .Should()
            .Equal("assigned", "extension_requested", "extension_rejected", "submitted");
        Task(await owner.Update(id, new()
        {
            ["status"] = "approved"
        }))["status"]!.ToString().Should().Be("approved");
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task RecheckUsesNewFutureDeadlineAndKeepsThePriorReportAndDeadline(bool previousDeadlineExpired)
    {
        var id = await Assign();
        var staff = Controller(7, "WAREHOUSE_STAFF");
        var owner = Controller(1, "BUSINESS_OWNER");
        var input = JsonNode.Parse("""{"instrumentResults":{"20":{"conditionStatus":"normal"}}}""")!.AsObject();
        await staff.Submit(id, input);
        var row = await db.InventoryAuditTasks.SingleAsync();
        var stored = JsonNode.Parse(row.TaskJson)!.AsObject();
        var previousDeadline = previousDeadlineExpired ? DateTimeOffset.UtcNow.AddDays(-1).ToString("O") : stored["deadline"]!.ToString();
        stored["deadline"] = previousDeadline;
        row.TaskJson = stored.ToJsonString();
        await db.SaveChangesAsync();
        var deadline = DateTimeOffset.UtcNow.AddHours(1);
        var task = Task(await owner.Update(id, new()
        {
            ["status"] = "rejected",
            ["rejectionReason"] = "Đối chiếu lại số lượng",
            ["deadline"] = deadline.ToString("O")
        }));
        task["status"]!.ToString().Should().Be("rejected");
        task["isOverdue"]!.GetValue<bool>().Should().BeFalse();
        DateTimeOffset.Parse(task["deadline"]!.ToString()).Should().Be(deadline);
        (await db.InventoryAuditTasks.SingleAsync()).Deadline.Should().Be(deadline.UtcDateTime);
        task["recheckRequests"]![0]!["oldDeadline"]!.ToString().Should().Be(previousDeadline);
        task["recheckRequests"]![0]!["newDeadline"]!.ToString().Should().Be(deadline.ToUniversalTime().ToString("O"));
        var staffTask = Data(await staff.GetAll())["tasks"]![0]!;
        staffTask["isOverdue"]!.GetValue<bool>().Should().BeFalse();
        var report = Data(await owner.GetAll())["reports"]![0]!;
        report["review"]!["previousDeadline"]!.ToString().Should().Be(previousDeadline);
        report["review"]!["note"]!.ToString().Should().Be("Đối chiếu lại số lượng");
        await staff.Update(id, new()
        {
            ["status"] = "in_progress"
        });
        var resubmitted = Task(await staff.Submit(id, input));
        resubmitted["previousReports"]!.AsArray().Should().ContainSingle();
        resubmitted["previousReports"]![0]!["review"]!["deadline"]!.ToString().Should().Be(deadline.ToUniversalTime().ToString("O"));
    }

    [Fact]
    public async Task RecheckWithoutAValidFutureDeadlineDoesNotChangeSubmittedTaskOrReport()
    {
        var id = await Assign();
        await Controller(7, "WAREHOUSE_STAFF").Submit(id, JsonNode.Parse("""{"instrumentResults":{"20":{"conditionStatus":"normal"}}}""")!.AsObject());
        var owner = Controller(1, "BUSINESS_OWNER");
        var previousDeadline = Data(await owner.GetAll())["tasks"]![0]!["deadline"]!.ToString();
        foreach (var deadline in new string?[] { null, "invalid", DateTimeOffset.UtcNow.AddMinutes(-1).ToString("O") })
        {
            var update = new JsonObject { ["status"] = "rejected", ["rejectionReason"] = "Kiểm kê lại" };
            if (deadline != null)
                update["deadline"] = deadline;
            Assert.IsType<ObjectResult>(await owner.Update(id, update)).StatusCode.Should().Be(400);
        }
        var state = Data(await owner.GetAll());
        state["tasks"]![0]!["status"]!.ToString().Should().Be("submitted");
        state["tasks"]![0]!["deadline"]!.ToString().Should().Be(previousDeadline);
        state["tasks"]![0]!["recheckRequests"].Should().BeNull();
        state["reports"]![0]!["review"].Should().BeNull();
    }

    [Fact]
    public async Task WrongLocationIsRecordedSeparatelyAndApprovalDoesNotMarkThePianoLost()
    {
        var id = await Assign();
        db.Instruments.Add(new Instrument
        {
            InstrumentId = 20,
            InventoryNumber = "INS-20",
            Model = new InstrumentModel
            {
                ModelName = "132SW",
                Brand = new Brand { BrandName = "DIAPASON" }
            },
            SerialNumber = "123",
            Condition = "Used",
            Status = "Available",
            LocationId = 21
        });
        await db.SaveChangesAsync();
        var report = Task(await Controller(7, "WAREHOUSE_STAFF").Submit(id, JsonNode.Parse("""
            {"instrumentResults":{"20":{"conditionStatus":"wrong_location","note":"Đàn ở vị trí khác"}}}
            """)!.AsObject()));
        report["findings"]!["wrongLocationCount"]!.GetValue<int>().Should().Be(1);
        report["findings"]!["wrongLocationInstruments"]![0]!["instrumentId"]!.GetValue<int>().Should().Be(20);
        report["findings"]!["lostCount"]!.GetValue<int>().Should().Be(0);
        report["findings"]!["lostInstruments"]!.AsArray().Should().BeEmpty();
        (await db.Instruments.SingleAsync()).LocationId.Should().Be(21);
        (await db.InventoryTransactions.AnyAsync()).Should().BeFalse();
        Task(await Controller(1, "BUSINESS_OWNER").Update(id, new()
        {
            ["status"] = "approved"
        }));
        db.ChangeTracker.Clear();
        var piano = await db.Instruments.SingleAsync();
        piano.Status.Should().Be("Available");
        piano.LocationId.Should().BeNull();
        piano.Condition.Should().Be("Used");
        var movement = await db.InventoryTransactions.SingleAsync();
        movement.InstrumentId.Should().Be(20);
        movement.FromLocationId.Should().Be(21);
        movement.ToLocationId.Should().BeNull();
        movement.TransactionType.Should().Be("AuditLocationUnconfirmed");
        movement.ReferenceType.Should().Be("InventoryAudit");
        movement.Notes.Should().Contain(id);
        var repository = new InstrumentRepository(db);
        (await repository.GetAuditUnlocatedIdsAsync([20], default)).Should().Equal(20L);
        var selection = new OutboundSelectionRepository(db);
        var conflict = await selection.GetAuditConflictAsync([20], default);
        var submitted = DateTimeOffset.Parse(report["submittedAt"]!.ToString()).ToOffset(TimeSpan.FromHours(7));
        conflict.Should().Contain("DIAPASON 132SW").And.Contain("serial 123").And.Contain("Staff")
            .And.Contain($"gửi báo cáo lúc {submitted:HH:mm:ss dd/MM/yyyy}");
        var groups = new InstrumentGroupRepository(db);
        (await groups.GetPricedInstrumentsAsync(default)).Should().BeEmpty();

        piano.LocationId = 21;
        await db.SaveChangesAsync();
        (await repository.GetAuditUnlocatedIdsAsync([20], default)).Should().BeEmpty();
        (await selection.GetAuditConflictAsync([20], default)).Should().BeNull();
    }

    private async Task<string> AssignTraceTask()
    {
        await Seed();
        var origin = await db.WarehouseLocations.SingleAsync();
        origin.Zone = "Khu Đàn cơ";
        origin.Aisle = "Dãy A";
        origin.Rack = "1";
        db.WarehouseLocations.AddRange(
            new WarehouseLocation { LocationId = 22, LocationCode = "TRACE-2", Zone = "Khu Đàn cơ", Aisle = "Dãy A", Rack = "2", IsActive = true },
            new WarehouseLocation { LocationId = 23, LocationCode = "TRACE-3", Zone = "Khu Đàn cơ", Aisle = "Dãy A", Rack = "3", IsActive = true });
        db.Brands.Add(new Brand { BrandId = 1, BrandName = "Yamaha" });
        db.InstrumentTypes.Add(new InstrumentType { InstrumentTypeId = 1, TypeName = "Piano" });
        db.InstrumentModels.Add(new InstrumentModel { ModelId = 1, BrandId = 1, InstrumentTypeId = 1, ModelName = "U3" });
        foreach (var (id, locationId) in new[] { (20, 21), (30, 22), (40, 23) })
            db.Instruments.Add(new Instrument
            {
                InstrumentId = id,
                InventoryNumber = $"INS-{id}",
                SerialNumber = $"SERIAL-{id}",
                ModelId = 1,
                InstrumentTypeId = 1,
                Condition = "Used",
                Status = "Available",
                LocationId = locationId
            });
        await db.SaveChangesAsync();
        return Task(await Controller(1, "BUSINESS_OWNER").Create(Input(), default))["id"]!.ToString();
    }

    private async Task<string> AssignTwoPianoTraceTask()
    {
        await Seed();
        var origin = await db.WarehouseLocations.SingleAsync();
        origin.Zone = "Khu Đàn cơ";
        origin.Aisle = "Dãy A";
        origin.Rack = "1";
        db.WarehouseLocations.Add(new WarehouseLocation { LocationId = 22, LocationCode = "TRACE-2", Zone = "Khu Đàn cơ", Aisle = "Dãy A", Rack = "2", IsActive = true });
        db.Brands.Add(new Brand { BrandId = 1, BrandName = "Yamaha" });
        db.InstrumentTypes.Add(new InstrumentType { InstrumentTypeId = 1, TypeName = "Piano" });
        db.InstrumentModels.Add(new InstrumentModel { ModelId = 1, BrandId = 1, InstrumentTypeId = 1, ModelName = "U3" });
        foreach (var (id, locationId) in new[] { (20, 21), (30, 22) })
            db.Instruments.Add(new Instrument
            {
                InstrumentId = id,
                InventoryNumber = $"INS-{id}",
                SerialNumber = $"SERIAL-{id}",
                ModelId = 1,
                InstrumentTypeId = 1,
                Condition = "Used",
                Status = "Available",
                LocationId = locationId
            });
        await db.SaveChangesAsync();

        var assignment = Input();
        assignment["selectedLocations"] = new JsonArray(
            new JsonObject { ["locationId"] = 21, ["locationCode"] = "A1-01" },
            new JsonObject { ["locationId"] = 22, ["locationCode"] = "TRACE-2" });
        (assignment["items"] as JsonArray)!.Add(new JsonObject
        {
            ["type"] = "INSTRUMENT",
            ["instrumentId"] = 30,
            ["modelName"] = "U3",
            ["serialNumber"] = "SERIAL-30",
            ["condition"] = "Used",
            ["locationId"] = 22
        });
        return Task(await Controller(1, "BUSINESS_OWNER").Create(assignment, default))["id"]!.ToString();
    }

    private static JsonObject TraceInput(bool found)
    {
        var input = JsonNode.Parse("""
        {"instrumentResults":{"20":{"conditionStatus":"wrong_location","locationTrace":{"enabled":true,"outcome":"forged","steps":[
          {"locationId":21,"locationLabel":"forged","observation":"instrument","observedInstrumentId":30,"observedSerialNumber":"forged"},
          {"locationId":22,"observation":"instrument","observedInstrumentId":40},
          {"locationId":23,"observation":"empty"}
        ]}}}}
        """)!.AsObject();
        if (found)
        {
            var last = input["instrumentResults"]!["20"]!["locationTrace"]!["steps"]![2]!;
            last["observation"] = "instrument";
            last["observedInstrumentId"] = 20;
        }
        return input;
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task LocationTraceSavesObservationsAndOnlyUpdatesAllLocationsWhenOwnerApproves(bool found)
    {
        var id = await AssignTraceTask();
        var input = TraceInput(found);
        if (found)
            input["instrumentResults"]!["20"]!["conditionStatus"] = "lost";
        var report = Task(await Controller(7, "WAREHOUSE_STAFF").Submit(id, input));
        var trace = report["instrumentResults"]!["20"]!["locationTrace"]!;
        trace["outcome"]!.ToString().Should().Be(found ? "found" : "not_found");
        trace["steps"]!.AsArray().Should().HaveCount(3);
        trace["steps"]![0]!["locationLabel"]!.ToString().Should().Be("Khu Đàn cơ › Dãy A › Ô 1");
        trace["steps"]![0]!["observedSerialNumber"]!.ToString().Should().Be("SERIAL-30");
        report["findings"]!["wrongLocationCount"]!.GetValue<int>().Should().Be(found ? 0 : 1);
        report["findings"]!["foundElsewhereCount"]!.GetValue<int>().Should().Be(found ? 1 : 0);
        report["findings"]!["lostCount"]!.GetValue<int>().Should().Be(0);
        if (found)
            trace["foundLocationId"]!.GetValue<long>().Should().Be(23);
        (await db.Instruments
            .OrderBy(i => i.InstrumentId)
            .Select(i => i.LocationId)
            .ToListAsync()).Should().Equal(21, 22, 23);
        Task(await Controller(1, "BUSINESS_OWNER").Update(id, new()
        {
            ["status"] = "approved"
        }));
        (await db.Instruments
            .OrderBy(i => i.InstrumentId)
            .Select(i => i.LocationId)
            .ToListAsync()).Should().Equal(found ? 23 : null, 21, 22);
        (await db.Instruments.Select(i => i.Status).ToListAsync()).Should().OnlyContain(status => status == "Available");
        var movements = await db.InventoryTransactions.OrderBy(t => t.InstrumentId).ToListAsync();
        movements.Should().HaveCount(3);
        movements.Select(t => t.FromLocationId).Should().Equal(21, 22, 23);
        movements
            .Select(t => t.ToLocationId)
            .Should()
            .Equal(found ? 23 : null, 21, 22);
        movements.Should().OnlyContain(t => t.PerformedBy == 1 && t.ReferenceType == "InventoryAudit" && t.Notes!.Contains(id));
        movements[0].TransactionType.Should().Be(found ? "AuditLocationCorrection" : "AuditLocationUnconfirmed");
        var stored = Data(await Controller(1, "BUSINESS_OWNER").GetAll());
        var approved = stored["tasks"]!.AsArray().Single()!.AsObject();
        var savedReport = stored["reports"]!.AsArray().Single()!.AsObject();
        await new InventoryAuditStockUpdater(db).Apply(approved, savedReport, 1);
        (await db.InventoryTransactions.CountAsync()).Should().Be(3);
    }

    [Theory]
    [InlineData("moved")]
    [InlineData("occupied")]
    [InlineData("inactive")]
    [InlineData("conflicting-result")]
    [InlineData("held")]
    public async Task ApprovalRejectsStaleOrConflictingLocationChainsWithoutMovingAnyPiano(string scenario)
    {
        var id = await AssignTraceTask();
        var report = Task(await Controller(7, "WAREHOUSE_STAFF").Submit(id, TraceInput(true)));
        if (scenario == "moved")
            (await db.Instruments.FindAsync(20L))!.LocationId = 22;
        if (scenario == "inactive")
            (await db.WarehouseLocations.FindAsync(23L))!.IsActive = false;
        if (scenario == "occupied")
            db.Instruments.Add(new Instrument
            {
                InstrumentId = 50,
                InventoryNumber = "EXTRA",
                ModelId = 1,
                InstrumentTypeId = 1,
                Condition = "Used",
                Status = "Available",
                LocationId = 23
            });
        if (scenario == "held")
            db.RepairOrders.Add(new RepairOrder
            {
                RepairOrderId = 1,
                InstrumentId = 30,
                TechnicianId = 7,
                Status = "INSPECTING",
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            });
        if (scenario == "conflicting-result")
        {
            var row = await db.InventoryAuditTasks.SingleAsync();
            var saved = JsonNode.Parse(row.ReportsJson)!.AsArray();
            saved[0]!["items"]!.AsArray().Add(new JsonObject { ["type"] = "INSTRUMENT", ["instrumentId"] = 30, ["locationId"] = 22 });
            saved[0]!["instrumentResults"]!["30"] = new JsonObject { ["conditionStatus"] = "normal" };
            row.ReportsJson = saved.ToJsonString();
        }
        await db.SaveChangesAsync();
        var before = await db.Instruments
            .OrderBy(i => i.InstrumentId)
            .Select(i => i.LocationId)
            .ToListAsync();
        Assert.IsType<ObjectResult>(await Controller(1, "BUSINESS_OWNER").Update(id, new()
        {
            ["status"] = "approved"
        })).StatusCode.Should().Be(409);
        db.ChangeTracker.Clear();
        (await db.Instruments
            .OrderBy(i => i.InstrumentId)
            .Select(i => i.LocationId)
            .ToListAsync()).Should().Equal(before);
        (await db.InventoryTransactions.CountAsync()).Should().Be(0);
        (await db.InventoryAuditStockApplications.CountAsync()).Should().Be(0);
        Data(await Controller(1, "BUSINESS_OWNER").GetAll())["tasks"]![0]!["status"]!.ToString().Should().Be("submitted");
    }

    [Fact]
    public async Task TwoPianosSwappedBetweenOccupiedCellsAreCorrectedTogetherAndAppearInBothHistories()
    {
        var id = await AssignTraceTask();
        var input = TraceInput(true);
        var steps = input["instrumentResults"]!["20"]!["locationTrace"]!["steps"]!.AsArray();
        steps.RemoveAt(2);
        steps[1]!["observedInstrumentId"] = 20;
        Task(await Controller(7, "WAREHOUSE_STAFF").Submit(id, input));
        Task(await Controller(1, "BUSINESS_OWNER").Update(id, new()
        {
            ["status"] = "approved"
        }));
        (await db.Instruments
            .OrderBy(i => i.InstrumentId)
            .Select(i => i.LocationId)
            .ToListAsync()).Should().Equal(22, 21, 23);
        foreach (var instrumentId in new[] { 20, 30 })
        {
            var history = await new InventoryAuditItemHistory(db).Read(new JsonObject { ["type"] = "INSTRUMENT", ["instrumentId"] = instrumentId }, default);
            history.Events.Should().ContainSingle(e => e.Action == "AuditLocationCorrection" && e.Actor == "Owner"
                && e.FromLocationId == (instrumentId == 20 ? 21 : 22) && e.ToLocationId == (instrumentId == 20 ? 22 : 21));
        }
        (await db.InventoryTransactions.CountAsync()).Should().Be(2);
    }

    [Fact]
    public async Task ObservingNormallyMarkedPianoInAnotherCellReconcilesOldCellBeforeSubmitAndApproval()
    {
        var id = await AssignTwoPianoTraceTask();
        var input = JsonNode.Parse("""
            {"instrumentResults":{
              "20":{"conditionStatus":"normal"},
              "30":{"conditionStatus":"wrong_location","locationTrace":{"enabled":true,"steps":[
                {"locationId":22,"observation":"instrument","observedInstrumentId":20,"expectedLocationId":21},
                {"locationId":21,"observation":"instrument","observedInstrumentId":30,"expectedLocationId":22}
              ]}}
            }}
            """)!.AsObject();

        var submitResult = await Controller(7, "WAREHOUSE_STAFF").Submit(id, input);
        if (submitResult is ObjectResult { StatusCode: >= 400 } error)
            throw new Xunit.Sdk.XunitException($"Submit failed ({error.StatusCode}): {error.Value}");
        var report = Task(submitResult);
        report["instrumentResults"]!["20"]!["conditionStatus"]!.ToString().Should().Be("wrong_location");
        var reciprocalTrace = report["instrumentResults"]!["20"]!["locationTrace"]!;
        reciprocalTrace["outcome"]!.ToString().Should().Be("found");
        reciprocalTrace["steps"]!.AsArray().Should().HaveCount(2);
        reciprocalTrace["steps"]![0]!["locationId"]!.GetValue<long>().Should().Be(21);
        reciprocalTrace["steps"]![0]!["observedInstrumentId"]!.GetValue<long>().Should().Be(30);
        reciprocalTrace["steps"]![0]!["observedSerialNumber"]!.ToString().Should().Be("SERIAL-30");
        reciprocalTrace["steps"]![1]!["locationId"]!.GetValue<long>().Should().Be(22);
        reciprocalTrace["steps"]![1]!["observedInstrumentId"]!.GetValue<long>().Should().Be(20);
        reciprocalTrace["steps"]![1]!["observedSerialNumber"]!.ToString().Should().Be("SERIAL-20");
        report["instrumentResults"]!["30"]!["locationTrace"]!["outcome"]!.ToString().Should().Be("found");

        // Simulate a report saved by the previous version, where the displaced
        // piano had only a synthetic one-step "empty" trace.
        var storedRow = await db.InventoryAuditTasks.SingleAsync();
        var storedReports = JsonNode.Parse(storedRow.ReportsJson)!.AsArray();
        storedReports[0]!["instrumentResults"]!["20"]!["locationTrace"] = new JsonObject
        {
            ["enabled"] = true,
            ["steps"] = new JsonArray(new JsonObject { ["locationId"] = 21, ["observation"] = "empty" }),
            ["outcome"] = "not_found"
        };
        storedRow.ReportsJson = storedReports.ToJsonString();
        await db.SaveChangesAsync();

        var approvalResult = await Controller(1, "BUSINESS_OWNER").Update(id, new()
        {
            ["status"] = "approved"
        });
        if (approvalResult is ObjectResult { StatusCode: >= 400 } approvalError)
            throw new Xunit.Sdk.XunitException($"Approval failed ({approvalError.StatusCode}): {approvalError.Value}");
        Task(approvalResult);
        db.ChangeTracker.Clear();
        var instruments = await db.Instruments.OrderBy(instrument => instrument.InstrumentId).ToListAsync();
        instruments.Single(instrument => instrument.InstrumentId == 20).LocationId.Should().Be(22);
        instruments.Single(instrument => instrument.InstrumentId == 30).LocationId.Should().Be(21);
        instruments
            .Select(instrument => instrument.Status)
            .Should()
            .OnlyContain(status => status == "Available");
        var movements = await db.InventoryTransactions
            .OrderBy(movement => movement.InstrumentId)
            .ToListAsync();
        movements.Should().HaveCount(2);
        movements
            .Select(movement => movement.FromLocationId)
            .Should()
            .Equal(21, 22);
        movements.Select(movement => movement.ToLocationId).Should().Equal(22, 21);
        var savedAfterApproval = Data(await Controller(1, "BUSINESS_OWNER").GetAll())["reports"]![0]!;
        savedAfterApproval["instrumentResults"]!["20"]!["locationTrace"]!["outcome"]!.ToString().Should().Be("found");
        savedAfterApproval["instrumentResults"]!["20"]!["locationTrace"]!["steps"]!.AsArray().Should().HaveCount(2);
    }

    [Fact]
    public async Task SubmitRejectsOnePianoObservedInTwoDifferentCells()
    {
        var id = await AssignTraceTask();
        var input = JsonNode.Parse("""
            {"instrumentResults":{
              "20":{"conditionStatus":"wrong_location","locationTrace":{"enabled":true,"steps":[
                {"locationId":21,"observation":"instrument","observedInstrumentId":30,"expectedLocationId":22},
                {"locationId":22,"observation":"instrument","observedInstrumentId":20,"expectedLocationId":21},
                {"locationId":23,"observation":"instrument","observedInstrumentId":30,"expectedLocationId":22}
              ]}},
              "30":{"conditionStatus":"wrong_location","locationTrace":{"enabled":true,"steps":[
                {"locationId":22,"observation":"empty"}
              ]}},
              "40":{"conditionStatus":"normal"}
            }}
            """)!.AsObject();

        var result = await Controller(7, "WAREHOUSE_STAFF").Submit(id, input);
        Assert.IsType<ObjectResult>(result).StatusCode.Should().Be(400);
    }

    [Fact]
    public async Task FoundLostPianoCanReplaceAuditedPianoAndBothLocationChangesAreRecorded()
    {
        var id = await AssignTraceTask();
        var replacement = await db.Instruments.SingleAsync(instrument => instrument.InstrumentId == 30);
        replacement.Status = "Lost";
        replacement.LocationId = null;
        await db.SaveChangesAsync();

        var input = JsonNode.Parse("""
            {"instrumentResults":{"20":{"conditionStatus":"wrong_location","locationTrace":{"enabled":true,"steps":[
              {"locationId":21,"observation":"instrument","observedInstrumentId":30,"observedInstrumentStatus":"Lost","expectedLocationId":null}
            ]}}}}
            """)!.AsObject();
        var submitted = Task(await Controller(7, "WAREHOUSE_STAFF").Submit(id, input));
        submitted["instrumentResults"]!["20"]!["locationTrace"]!["outcome"]!.ToString().Should().Be("replacement_found");

        Task(await Controller(1, "BUSINESS_OWNER").Update(id, new()
        {
            ["status"] = "approved"
        }));
        db.ChangeTracker.Clear();
        var instruments = await db.Instruments.OrderBy(instrument => instrument.InstrumentId).ToListAsync();
        instruments.Single(instrument => instrument.InstrumentId == 20).LocationId.Should().BeNull();
        instruments.Single(instrument => instrument.InstrumentId == 20).Status.Should().Be("Lost");
        instruments.Single(instrument => instrument.InstrumentId == 30).LocationId.Should().Be(21);
        instruments.Single(instrument => instrument.InstrumentId == 30).Status.Should().Be("Available");

        var movements = await db.InventoryTransactions
            .OrderBy(movement => movement.InstrumentId)
            .ToListAsync();
        movements.Should().HaveCount(2);
        movements
            .Select(movement => movement.TransactionType)
            .Should()
            .Equal("AuditLocationUnconfirmed", "AuditLocationCorrection");
        movements
            .Select(movement => movement.FromLocationId)
            .Should()
            .Equal(21, null);
        movements
            .Select(movement => movement.ToLocationId)
            .Should()
            .Equal(null, 21);
        foreach (var (instrumentId, movementType) in new[] { (20, "AuditLocationUnconfirmed"), (30, "AuditLocationCorrection") })
        {
            var history = await new InventoryAuditItemHistory(db).Read(
                new JsonObject { ["type"] = "INSTRUMENT", ["instrumentId"] = instrumentId }, default);
            history.Events.Should().ContainSingle(e => e.Action == movementType && e.Actor == "Owner");
        }
    }

    [Fact]
    public async Task ApprovedLegacyTraceIsReconciledOnceWithoutReapplyingStockOrOverwritingLaterMovements()
    {
        var id = await AssignTraceTask();
        Task(await Controller(7, "WAREHOUSE_STAFF").Submit(id, TraceInput(true)));
        var row = await db.InventoryAuditTasks.SingleAsync();
        var task = JsonNode.Parse(row.TaskJson)!.AsObject();
        var report = JsonNode.Parse(row.ReportsJson)!.AsArray()[0]!.AsObject();
        task["status"] = "approved";
        task["stockAppliedAt"] = DateTime.UtcNow.ToString("O");
        row.Status = "approved";
        row.TaskJson = task.ToJsonString();
        db.InventoryAuditStockApplications.Add(new InventoryAuditStockApplication
        {
            ReportId = report["id"]!.ToString(),
            TaskId = id,
            AppliedBy = 1,
            AppliedAt = DateTime.UtcNow,
            ChangesJson = "[]"
        });
        await db.SaveChangesAsync();
        var updater = new InventoryAuditStockUpdater(db);
        await updater.ReconcileApproved(new InventoryAuditStore(db), Microsoft.Extensions.Logging.Abstractions.NullLogger.Instance);
        (await db.Instruments
            .OrderBy(i => i.InstrumentId)
            .Select(i => i.LocationId)
            .ToListAsync()).Should().Equal(23, 21, 22);
        (await db.InventoryTransactions.CountAsync()).Should().Be(3);
        (await db.Instruments.FindAsync(20L))!.LocationId = 99;
        await db.SaveChangesAsync();
        await updater.ReconcileApproved(new InventoryAuditStore(db), Microsoft.Extensions.Logging.Abstractions.NullLogger.Instance);
        (await db.Instruments.FindAsync(20L))!.LocationId.Should().Be(99);
        (await db.InventoryTransactions.CountAsync()).Should().Be(3);
    }

    [Theory]
    [InlineData("incomplete")]
    [InlineData("unknown")]
    [InlineData("wrong-location")]
    [InlineData("duplicate")]
    [InlineData("origin")]
    public async Task InvalidLocationTraceCannotSubmitAReport(string scenario)
    {
        var id = await AssignTraceTask();
        var input = TraceInput(true);
        var steps = input["instrumentResults"]!["20"]!["locationTrace"]!["steps"]!.AsArray();
        if (scenario == "incomplete")
        {
            steps.RemoveAt(2);
            steps[1]!["observation"] = "";
            steps[1]!.AsObject().Remove("observedInstrumentId");
        }
        if (scenario == "unknown")
            steps[0]!["observedInstrumentId"] = 999;
        if (scenario == "wrong-location")
            steps[1]!["locationId"] = 23;
        if (scenario == "duplicate")
            steps[1]!["observedInstrumentId"] = 30;
        if (scenario == "origin")
            steps[0]!["observedInstrumentId"] = 20;
        Assert.IsType<ObjectResult>(await Controller(7, "WAREHOUSE_STAFF").Submit(id, input)).StatusCode.Should().Be(400);
        var saved = Data(await Controller(1, "BUSINESS_OWNER").GetAll());
        saved["reports"]!.AsArray().Should().BeEmpty();
        saved["tasks"]![0]!["status"]!.ToString().Should().Be("pending");
    }

    [Fact]
    public async Task PendingComparisonSurvivesExtensionAndAutomaticPartialSubmissionWithoutInventingMissingOutcome()
    {
        var id = await AssignTraceTask();
        var input = TraceInput(false);
        var steps = input["instrumentResults"]!["20"]!["locationTrace"]!["steps"]!.AsArray();
        steps.RemoveAt(2);
        steps.RemoveAt(1);
        var row = await db.InventoryAuditTasks.SingleAsync();
        var task = JsonNode.Parse(row.TaskJson)!.AsObject();
        task["deadline"] = DateTimeOffset.UtcNow.AddMinutes(-1).ToString("O");
        row.TaskJson = task.ToJsonString();
        await db.SaveChangesAsync();
        var requested = Task(await Controller(7, "WAREHOUSE_STAFF").RequestExtension(id, new()
        {
            ["reason"] = "Đang đối chiếu",
            ["draft"] = input
        }));
        requested["extensionRequest"]!["draft"]!["instrumentResults"]!["20"]!["locationTrace"]!["outcome"]!.ToString().Should().Be("pending");
        var rejected = Data(await Controller(1, "BUSINESS_OWNER").RejectExtension(id));
        rejected["report"]!["instrumentResults"]!["20"]!["locationTrace"]!["steps"]!.AsArray().Should().ContainSingle();
        rejected["report"]!["findings"]!["wrongLocationCount"]!.GetValue<int>().Should().Be(0);
        rejected["report"]!["findings"]!["foundElsewhereCount"]!.GetValue<int>().Should().Be(0);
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
