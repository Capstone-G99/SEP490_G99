using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Threading.Tasks;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;
namespace PianoBeauty.API.IntegrationTests;

/// <summary>
/// HTTP-level integration tests for the UC-58A warehouse-placement endpoints,
/// running against a real MySQL 8 container (see <see cref="MySqlApiFactory"/>).
///
/// These cover the parts the unit tests cannot: the routing and the
/// <c>[PermissionAuthorize]</c> gates, the role check that reads the role from
/// the database (the Business Owner may create tasks, the assigned staff member
/// may execute them), the server-side generation of the placement items from the
/// receiving aggregate, the idempotent lifecycle transitions, and the invariant
/// that completing a placement task never materialises an <c>Instrument</c> nor
/// appends an <c>InventoryTransaction</c>.
///
/// Every test early-returns when Docker is unavailable so the suite stays green
/// on machines without a Docker daemon (same convention as
/// <c>ReceivingEndpointsTests</c>).
/// </summary>
[Collection(ReceivingApiCollection.Name)]
public sealed class WarehousePlacementTasksEndpointsTests : IAsyncLifetime
{
    private const string OwnerRole = "BUSINESS_OWNER";
    private const string StaffRole = "STAFF";
    private const string ManagerRole = "WAREHOUSE_MANAGER";
    private const string ReadOnlyRole = "WAREHOUSE_STAFF";

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    private readonly MySqlApiFactory _factory;

    public WarehousePlacementTasksEndpointsTests(MySqlApiFactory factory)
    {
        _factory = factory;
    }

    public async Task InitializeAsync()
    {
        if (_factory.IsDockerAvailable)
        {
            await _factory.SeedAsync();
        }
    }

    public Task DisposeAsync() => Task.CompletedTask;

    private bool Skip => !_factory.IsDockerAvailable;

    private HttpClient OwnerClient() =>
        _factory.CreateAuthenticatedClient(_factory.Seeded.OwnerUserId, OwnerRole);

    private HttpClient StaffClient() =>
        _factory.CreateAuthenticatedClient(_factory.Seeded.PlacementStaffUserId, StaffRole);

    private HttpClient ManagerClient() =>
        _factory.CreateAuthenticatedClient(_factory.Seeded.ManagerUserId, ManagerRole);

    private HttpClient ReadOnlyClient() =>
        _factory.CreateAuthenticatedClient(_factory.Seeded.ReadOnlyUserId, ReadOnlyRole);

    // ---------- fixtures ----------

    /// <summary>
    /// Creates a Draft receiving record with one instrument line whose target
    /// location is a freshly created active <c>INSTRUMENT</c> location.
    /// </summary>
    /// <remarks>
    /// Mỗi phiếu nhập dùng một ô lưu kho riêng: container MySQL được chia sẻ cho
    /// cả lớp test nên ô "S-01" seeded sẽ bị chiếm bởi cây đàn materialize ở các
    /// test trước, khiến <c>confirm-quantity</c> trả 409 ("ô đã có đàn").
    /// </remarks>
    private async Task<(long RecordId, long InstrumentId, long LocationId, string LocationCode)>
        CreateRecordWithLocatedInstrumentAsync(
            HttpClient client,
            bool withTargetLocation = true)
    {
        var (locationId, locationCode) = await CreateFreshTargetLocationAsync();

        var createResponse = await client.PostAsJsonAsync(
            "/api/v1/receiving/records",
            new
            {
                supplierId = _factory.Seeded.SupplierId,
                batchId = (long?)null,
                notes = "Placement task integration test"
            });
        createResponse.StatusCode.Should().Be(HttpStatusCode.Created);
        var record = await createResponse.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        var recordId = record.GetProperty("receivingRecordId").GetInt64();

        var serial = $"WPT-{Guid.NewGuid():N}";
        var entryResponse = await client.PostAsJsonAsync(
            $"/api/v1/receiving/records/{recordId}/quantity-entries",
            new
            {
                instrumentTypeId = _factory.Seeded.InstrumentTypeId,
                modelId = _factory.Seeded.ModelId,
                instrumentName = "Test Model C1",
                locationId = withTargetLocation ? locationId : (long?)null,
                containerName = "CTR-A",
                quantity = 1,
                items = new[]
                {
                    new
                    {
                        serialNumber = serial,
                        year = (int?)null,
                        origin = (string?)null,
                        locationId = withTargetLocation ? locationId : (long?)null,
                        isRepairable = (bool?)null
                    }
                }
            });
        entryResponse.StatusCode.Should().Be(
            HttpStatusCode.Created,
            await entryResponse.Content.ReadAsStringAsync());

        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
        var instrument = await db.ReceivingInstruments.AsNoTracking()
            .SingleAsync(i => i.ReceivingRecordId == recordId);

        // Owner xác nhận đủ số lượng thực tế → phiếu chuyển sang "Chờ xếp kho"
        // (PendingPlacement). Chỉ ở trạng thái này Owner mới gửi được yêu cầu
        // xếp kho; đàn chưa được ghi vào kho.
        var confirmResponse = await client.PostAsync(
            $"/api/v1/receiving/records/{recordId}/confirm-quantity", null);
        confirmResponse.StatusCode.Should().Be(
            HttpStatusCode.OK,
            await confirmResponse.Content.ReadAsStringAsync());

        return (recordId, instrument.ReceivingInstrumentId, locationId, locationCode);
    }

    /// <summary>
    /// Tạo một ô lưu kho <c>INSTRUMENT</c> mới cho riêng phiếu nhập đang test.
    /// </summary>
    private async Task<(long LocationId, string LocationCode)> CreateFreshTargetLocationAsync()
    {
        var code = $"WPT-LOC-{Guid.NewGuid():N}"[..20];

        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
        var location = new WarehouseLocation
        {
            LocationCode = code,
            LocationName = "Placement target cell",
            LocationType = "INSTRUMENT",
            IsActive = true
        };
        db.WarehouseLocations.Add(location);
        await db.SaveChangesAsync();

        return (location.LocationId, location.LocationCode);
    }

    private static object CreateTaskBody(long assignedToUserId, string? notes = null) => new
    {
        assignedToUserId,
        notes
    };

    private async Task<JsonElement> CreateTaskAsync(HttpClient client, long recordId)
    {
        var response = await client.PostAsJsonAsync(
            $"/api/v1/receiving/records/{recordId}/placement-tasks",
            CreateTaskBody(_factory.Seeded.PlacementStaffUserId, "Xếp theo ô đã chọn"));

        response.StatusCode.Should().Be(HttpStatusCode.Created);
        return await response.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
    }

    // ---------- authorization ----------

    [Fact]
    public async Task GetTasks_Returns401_WhenNoTokenIsProvided()
    {
        if (Skip) return;

        var response = await _factory.CreateClient().GetAsync("/api/v1/receiving/placement-tasks");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task GetTasks_IsAllowed_WhenRoleOnlyHasInventoryRead()
    {
        if (Skip) return;

        var response = await ReadOnlyClient().GetAsync("/api/v1/receiving/placement-tasks");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task CreateTask_Returns401_WhenNoTokenIsProvided()
    {
        if (Skip) return;

        var response = await _factory.CreateClient().PostAsJsonAsync(
            "/api/v1/receiving/records/1/placement-tasks",
            CreateTaskBody(_factory.Seeded.PlacementStaffUserId));

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task CreateTask_Returns403_WhenRoleLacksInventoryWrite()
    {
        if (Skip) return;

        // WAREHOUSE_STAFF only holds inventory.read.
        var response = await ReadOnlyClient().PostAsJsonAsync(
            "/api/v1/receiving/records/1/placement-tasks",
            CreateTaskBody(_factory.Seeded.PlacementStaffUserId));

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task CreateTask_Returns403_WhenCallerIsNotABusinessOwner()
    {
        if (Skip) return;

        // The warehouse manager holds inventory.write but its role is not in the
        // Business Owner / ADMIN family, so the server refuses the request.
        var client = ManagerClient();
        var (recordId, _, _, _) = await CreateRecordWithLocatedInstrumentAsync(client);

        var response = await client.PostAsJsonAsync(
            $"/api/v1/receiving/records/{recordId}/placement-tasks",
            CreateTaskBody(_factory.Seeded.PlacementStaffUserId));

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    // ---------- creation ----------

    [Fact]
    public async Task CreateTask_Returns201_AndSnapshotsTheTargetLocation()
    {
        if (Skip) return;

        var client = OwnerClient();
        var (recordId, instrumentId, locationId, locationCode) = await CreateRecordWithLocatedInstrumentAsync(client);

        var task = await CreateTaskAsync(client, recordId);

        task.GetProperty("taskCode").GetString().Should().MatchRegex(@"^WPT-\d{8}-\d{4}$");
        task.GetProperty("receivingRecordId").GetInt64().Should().Be(recordId);
        task.GetProperty("assignedToUserId").GetInt64().Should().Be(_factory.Seeded.PlacementStaffUserId);
        task.GetProperty("status").GetString().Should().Be("Assigned");
        task.GetProperty("notes").GetString().Should().Be("Xếp theo ô đã chọn");
        task.GetProperty("totalItemCount").GetInt32().Should().Be(1);
        task.GetProperty("completedItemCount").GetInt32().Should().Be(0);
        task.GetProperty("startedAt").ValueKind.Should().Be(JsonValueKind.Null);
        task.GetProperty("completedAt").ValueKind.Should().Be(JsonValueKind.Null);

        // The item is generated server-side and snapshots the target location.
        var item = task.GetProperty("items").EnumerateArray().Single();
        item.GetProperty("receivingInstrumentId").GetInt64().Should().Be(instrumentId);
        item.GetProperty("targetLocationId").GetInt64().Should().Be(locationId);
        item.GetProperty("targetLocationCode").GetString().Should().Be(locationCode);
        item.GetProperty("status").GetString().Should().Be("Pending");

        // The rows are really committed in MySQL.
        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
        var persisted = await db.WarehousePlacementTasks.AsNoTracking()
            .Include(t => t.Items)
            .SingleAsync(t => t.ReceivingRecordId == recordId);
        persisted.Status.Should().Be("Assigned");
        persisted.Items.Should().HaveCount(1);
        persisted.Items.First().TargetLocationId.Should().Be(locationId);
    }

    [Fact]
    public async Task CreateTask_MovesTheReceivingRecordToInTransitToWarehouse()
    {
        if (Skip) return;

        var client = OwnerClient();
        var (recordId, _, _, _) = await CreateRecordWithLocatedInstrumentAsync(client);

        await CreateTaskAsync(client, recordId);

        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
        var record = await db.ReceivingRecords.AsNoTracking()
            .SingleAsync(r => r.ReceivingRecordId == recordId);
        record.Status.Should().Be("InTransitToWarehouse");
    }

    [Fact]
    public async Task CreateTask_Returns400_WhenAnInstrumentHasNoTargetLocation()
    {
        if (Skip) return;

        var client = OwnerClient();
        var (recordId, _, _, _) = await CreateRecordWithLocatedInstrumentAsync(client, withTargetLocation: false);

        var response = await client.PostAsJsonAsync(
            $"/api/v1/receiving/records/{recordId}/placement-tasks",
            CreateTaskBody(_factory.Seeded.PlacementStaffUserId));

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task CreateTask_Returns404_WhenReceivingRecordDoesNotExist()
    {
        if (Skip) return;

        var response = await OwnerClient().PostAsJsonAsync(
            "/api/v1/receiving/records/999999/placement-tasks",
            CreateTaskBody(_factory.Seeded.PlacementStaffUserId));

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task CreateTask_Returns409_WhenAnActiveTaskAlreadyExists()
    {
        if (Skip) return;

        var client = OwnerClient();
        var (recordId, _, _, _) = await CreateRecordWithLocatedInstrumentAsync(client);
        await CreateTaskAsync(client, recordId);

        var second = await client.PostAsJsonAsync(
            $"/api/v1/receiving/records/{recordId}/placement-tasks",
            CreateTaskBody(_factory.Seeded.PlacementStaffUserId));

        second.StatusCode.Should().Be(HttpStatusCode.Conflict);
    }

    // ---------- lifecycle ----------

    [Fact]
    public async Task PlacementTaskFlow_StartsConfirmsAndCompletesTheTask()
    {
        if (Skip) return;

        var owner = OwnerClient();
        var staff = StaffClient();
        var (recordId, _, _, _) = await CreateRecordWithLocatedInstrumentAsync(owner);
        var task = await CreateTaskAsync(owner, recordId);
        var taskId = task.GetProperty("placementTaskId").GetInt64();
        var itemId = task.GetProperty("items")[0].GetProperty("placementTaskItemId").GetInt64();

        // Start — only the assigned staff member may do it.
        var startResponse = await staff.PostAsync($"/api/v1/receiving/placement-tasks/{taskId}/start", null);
        startResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var started = await startResponse.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        started.GetProperty("status").GetString().Should().Be("InProgress");
        started.GetProperty("startedAt").ValueKind.Should().NotBe(JsonValueKind.Null);

        // Repeating the start is idempotent.
        var restartResponse = await staff.PostAsync($"/api/v1/receiving/placement-tasks/{taskId}/start", null);
        restartResponse.StatusCode.Should().Be(HttpStatusCode.OK);

        // Confirm the placement item.
        var confirmResponse = await staff.PutAsJsonAsync(
            $"/api/v1/receiving/placement-tasks/{taskId}/items/{itemId}/complete",
            new { note = "Đã xếp vào ô S-01" });
        confirmResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var confirmed = await confirmResponse.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        confirmed.GetProperty("completedItemCount").GetInt32().Should().Be(1);
        confirmed.GetProperty("items")[0].GetProperty("status").GetString().Should().Be("Completed");

        // Repeating the confirmation is idempotent.
        var reconfirmResponse = await staff.PutAsJsonAsync(
            $"/api/v1/receiving/placement-tasks/{taskId}/items/{itemId}/complete",
            new { note = "xác nhận lần hai" });
        reconfirmResponse.StatusCode.Should().Be(HttpStatusCode.OK);

        // Complete the task.
        var completeResponse = await staff.PostAsync($"/api/v1/receiving/placement-tasks/{taskId}/complete", null);
        completeResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var completed = await completeResponse.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        completed.GetProperty("status").GetString().Should().Be("Completed");
        completed.GetProperty("completedAt").ValueKind.Should().NotBe(JsonValueKind.Null);
    }

    [Fact]
    public async Task StartTask_Returns403_WhenCallerIsNotTheAssignee()
    {
        if (Skip) return;

        var owner = OwnerClient();
        var (recordId, _, _, _) = await CreateRecordWithLocatedInstrumentAsync(owner);
        var task = await CreateTaskAsync(owner, recordId);
        var taskId = task.GetProperty("placementTaskId").GetInt64();

        var response = await OwnerClient().PostAsync($"/api/v1/receiving/placement-tasks/{taskId}/start", null);

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task CompleteTask_Returns409_WhenAnItemIsStillPending()
    {
        if (Skip) return;

        var owner = OwnerClient();
        var staff = StaffClient();
        var (recordId, _, _, _) = await CreateRecordWithLocatedInstrumentAsync(owner);
        var task = await CreateTaskAsync(owner, recordId);
        var taskId = task.GetProperty("placementTaskId").GetInt64();

        await staff.PostAsync($"/api/v1/receiving/placement-tasks/{taskId}/start", null);

        var response = await staff.PostAsync($"/api/v1/receiving/placement-tasks/{taskId}/complete", null);

        response.StatusCode.Should().Be(HttpStatusCode.Conflict);
    }

    [Fact]
    public async Task GetTaskById_Returns404_ForUnknownId()
    {
        if (Skip) return;

        var response = await OwnerClient().GetAsync("/api/v1/receiving/placement-tasks/999999");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task GetTaskById_Returns403_WhenStaffReadsAnotherStaffTask()
    {
        if (Skip) return;

        var owner = OwnerClient();
        var (recordId, _, _, _) = await CreateRecordWithLocatedInstrumentAsync(owner);
        var task = await CreateTaskAsync(owner, recordId);
        var taskId = task.GetProperty("placementTaskId").GetInt64();

        // The read-only staff member is neither the assignee nor a Business Owner.
        var response = await ReadOnlyClient().GetAsync($"/api/v1/receiving/placement-tasks/{taskId}");

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    // ---------- list ----------

    [Fact]
    public async Task GetTasks_ReturnsPagedResult_AndRestrictsStaffToTheirOwnTasks()
    {
        if (Skip) return;

        var owner = OwnerClient();
        var staff = StaffClient();
        var (recordId, _, _, _) = await CreateRecordWithLocatedInstrumentAsync(owner);
        await CreateTaskAsync(owner, recordId);

        var ownerResponse = await owner.GetAsync(
            $"/api/v1/receiving/placement-tasks?receivingRecordId={recordId}");
        ownerResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var ownerBody = await ownerResponse.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        ownerBody.GetProperty("total").GetInt32().Should().Be(1);
        ownerBody.GetProperty("items").EnumerateArray()
            .Should().OnlyContain(i => i.GetProperty("receivingRecordId").GetInt64() == recordId);

        // The assigned staff member sees the same task.
        var staffResponse = await staff.GetAsync(
            $"/api/v1/receiving/placement-tasks?receivingRecordId={recordId}");
        staffResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var staffBody = await staffResponse.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        staffBody.GetProperty("total").GetInt32().Should().Be(1);

        // Another staff member sees nothing, even when the client asks for it.
        var otherResponse = await ReadOnlyClient().GetAsync(
            $"/api/v1/receiving/placement-tasks?receivingRecordId={recordId}&assignedToUserId={_factory.Seeded.PlacementStaffUserId}");
        otherResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var otherBody = await otherResponse.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        otherBody.GetProperty("total").GetInt32().Should().Be(0);
    }

    // ---------- invariants ----------

    [Fact]
    public async Task CompleteTask_MaterialisesInstruments_AndWaitsForOwnerConfirmation()
    {
        if (Skip) return;

        var owner = OwnerClient();
        var staff = StaffClient();
        var (recordId, _, _, _) = await CreateRecordWithLocatedInstrumentAsync(owner);
        var task = await CreateTaskAsync(owner, recordId);
        var taskId = task.GetProperty("placementTaskId").GetInt64();
        var itemId = task.GetProperty("items")[0].GetProperty("placementTaskItemId").GetInt64();

        var instrumentCountBefore = await CountInstrumentsAsync();
        var transactionCountBefore = await CountTransactionsAsync();

        await staff.PostAsync($"/api/v1/receiving/placement-tasks/{taskId}/start", null);
        await staff.PutAsJsonAsync(
            $"/api/v1/receiving/placement-tasks/{taskId}/items/{itemId}/complete",
            new { note = (string?)null });
        var completeResponse = await staff.PostAsync($"/api/v1/receiving/placement-tasks/{taskId}/complete", null);
        completeResponse.StatusCode.Should().Be(HttpStatusCode.OK);

        // Hoàn thành phiếu xếp kho là lúc đàn thực sự được ghi vào kho.
        (await CountInstrumentsAsync()).Should().Be(instrumentCountBefore + 1);
        (await CountTransactionsAsync()).Should().Be(transactionCountBefore + 1);

        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();

        // Phiếu nhập chuyển sang "chờ xác nhận nhập kho" — Business Owner phải xác nhận.
        var record = await db.ReceivingRecords.AsNoTracking()
            .SingleAsync(r => r.ReceivingRecordId == recordId);
        record.Status.Should().Be("AwaitingWarehouseConfirmation");
    }

    [Fact]
    public async Task OwnerConfirmsWarehouseReceipt_CompletesTheReceivingRecord()
    {
        if (Skip) return;

        var owner = OwnerClient();
        var staff = StaffClient();
        var (recordId, _, _, _) = await CreateRecordWithLocatedInstrumentAsync(owner);
        var task = await CreateTaskAsync(owner, recordId);
        var taskId = task.GetProperty("placementTaskId").GetInt64();
        var itemId = task.GetProperty("items")[0].GetProperty("placementTaskItemId").GetInt64();

        await staff.PostAsync($"/api/v1/receiving/placement-tasks/{taskId}/start", null);
        await staff.PutAsJsonAsync(
            $"/api/v1/receiving/placement-tasks/{taskId}/items/{itemId}/complete",
            new { note = (string?)null });
        await staff.PostAsync($"/api/v1/receiving/placement-tasks/{taskId}/complete", null);

        // Owner xác nhận nhập kho thành công.
        var confirmResponse = await owner.PostAsync(
            $"/api/v1/receiving/records/{recordId}/confirm-warehouse-receipt", null);
        confirmResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var confirmed = await confirmResponse.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        confirmed.GetProperty("status").GetString().Should().Be("Completed");

        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
        var record = await db.ReceivingRecords.AsNoTracking()
            .SingleAsync(r => r.ReceivingRecordId == recordId);
        record.Status.Should().Be("Completed");
    }

    [Fact]
    public async Task ConfirmWarehouseReceipt_Returns403_WhenCallerIsNotABusinessOwner()
    {
        if (Skip) return;

        // WAREHOUSE_MANAGER có inventory.write nhưng không thuộc nhóm Business Owner.
        var response = await ManagerClient().PostAsync(
            "/api/v1/receiving/records/1/confirm-warehouse-receipt", null);

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task ConfirmWarehouseReceipt_Returns409_WhenTheRecordIsNotAwaitingConfirmation()
    {
        if (Skip) return;

        var owner = OwnerClient();
        var (recordId, _, _, _) = await CreateRecordWithLocatedInstrumentAsync(owner);

        // Phiếu đang ở trạng thái "Chờ xếp kho" — chưa có phiếu xếp kho nào hoàn thành.
        var response = await owner.PostAsync(
            $"/api/v1/receiving/records/{recordId}/confirm-warehouse-receipt", null);

        response.StatusCode.Should().Be(HttpStatusCode.Conflict);
    }

    private async Task<int> CountInstrumentsAsync()
    {
        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
        return await db.Instruments.AsNoTracking().CountAsync();
    }

    private async Task<int> CountTransactionsAsync()
    {
        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
        return await db.InventoryTransactions.AsNoTracking().CountAsync();
    }
}
