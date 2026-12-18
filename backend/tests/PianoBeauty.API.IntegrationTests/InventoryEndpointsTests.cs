using System;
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
/// HTTP-level integration tests for the inventory transfer and stock-adjustment
/// endpoints, running against a real MySQL 8 container (see
/// <see cref="MySqlApiFactory"/>).
///
/// These cover the parts the unit tests cannot: the <c>[PermissionAuthorize]</c>
/// gate on <c>inventory.adjustment.approve</c> (staff may file an adjustment but
/// only a manager can approve it), the real <c>ExecuteInTransactionAsync</c>
/// wrapper around the paired transfer writes, and the fact that approval
/// genuinely appends one <c>Adjustment</c> row to the immutable transaction log.
///
/// Every test early-returns when Docker is unavailable, matching the convention
/// of <c>ReceivingEndpointsTests</c>.
/// </summary>
[Collection(ReceivingApiCollection.Name)]
public sealed class InventoryEndpointsTests : IAsyncLifetime
{
    private const string ManagerRole = "WAREHOUSE_MANAGER";
    private const string ReadOnlyRole = "WAREHOUSE_STAFF";
    private const string AdjusterRole = "WAREHOUSE_CLERK";

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    private readonly MySqlApiFactory _factory;

    public InventoryEndpointsTests(MySqlApiFactory factory)
    {
        _factory = factory;
    }

    public async Task InitializeAsync()
    {
        if (_factory.IsDockerAvailable)
        {
            await _factory.SeedAsync();
            await _factory.ResetInstrumentAsync();
        }
    }

    public Task DisposeAsync() => Task.CompletedTask;

    private bool Skip => !_factory.IsDockerAvailable;

    private HttpClient ManagerClient() =>
        _factory.CreateAuthenticatedClient(_factory.Seeded.ManagerUserId, ManagerRole);

    private HttpClient ReadOnlyClient() =>
        _factory.CreateAuthenticatedClient(_factory.Seeded.ReadOnlyUserId, ReadOnlyRole);

    private HttpClient AdjusterClient() =>
        _factory.CreateAuthenticatedClient(_factory.Seeded.AdjusterUserId, AdjusterRole);

    private static object TransferBody(long instrumentId, long toLocationId) => new
    {
        instrumentId,
        toLocationId,
        notes = "Integration test transfer"
    };

    private static object ApplySmartArrangementBody(string planId) => new
    {
        planId
    };

    private static object AdjustmentBody(long instrumentId, string type, string reason) => new
    {
        instrumentId,
        adjustmentType = type,
        quantity = 1,
        reason
    };

    /// <summary>Files a Damaged adjustment and returns its id.</summary>
    private async Task<long> FileAdjustmentAsync(HttpClient client, string type = "Damaged")
    {
        var response = await client.PostAsJsonAsync(
            "/api/v1/inventory/adjustments",
            AdjustmentBody(_factory.Seeded.InstrumentId, type, "Integration test adjustment"));

        response.StatusCode.Should().Be(HttpStatusCode.Created);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        return body.GetProperty("stockAdjustmentId").GetInt64();
    }

    // ---------- transfer ----------

    [Fact]
    public async Task SmartArrangement_PreviewIsReadOnly_ThenApplyUsesReturnedPlan()
    {
        if (Skip)
            return;

        await _factory.ResetInstrumentAsync();
        Dictionary<long, (string? Zone, string? Aisle)> originalLocations;
        Dictionary<long, long?> originalInstrumentLocations;
        await using (var snapshotScope = _factory.Services.CreateAsyncScope())
        {
            var snapshotDb = snapshotScope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
            originalLocations = await snapshotDb.WarehouseLocations
                .AsNoTracking()
                .Where(location => location.IsActive && location.LocationType == "INSTRUMENT")
                .ToDictionaryAsync(location => location.LocationId, location => new ValueTuple<string?, string?>(location.Zone, location.Aisle));
            originalInstrumentLocations = await snapshotDb.Instruments
                .AsNoTracking()
                .ToDictionaryAsync(instrument => instrument.InstrumentId, instrument => instrument.LocationId);
        }

        try
        {
            var previewResponse = await ManagerClient()
                .GetAsync("/api/v1/inventory/smart-arrangement/preview");

            previewResponse.StatusCode.Should().Be(HttpStatusCode.OK);
            var preview = await previewResponse.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
            var planId = preview.GetProperty("planId").GetString();
            planId.Should().NotBeNullOrWhiteSpace().And.HaveLength(64);

            await using (var verifyPreviewScope = _factory.Services.CreateAsyncScope())
            {
                var verifyPreviewDb = verifyPreviewScope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
                var locationsAfterPreview = await verifyPreviewDb.WarehouseLocations
                    .AsNoTracking()
                    .Where(location => originalLocations.Keys.Contains(location.LocationId))
                    .ToDictionaryAsync(location => location.LocationId, location => new ValueTuple<string?, string?>(location.Zone, location.Aisle));
                var instrumentsAfterPreview = await verifyPreviewDb.Instruments
                    .AsNoTracking()
                    .Where(instrument => originalInstrumentLocations.Keys.Contains(instrument.InstrumentId))
                    .ToDictionaryAsync(instrument => instrument.InstrumentId, instrument => instrument.LocationId);

                locationsAfterPreview.Should().BeEquivalentTo(originalLocations);
                instrumentsAfterPreview.Should().BeEquivalentTo(originalInstrumentLocations);
            }

            var applyResponse = await ManagerClient().PostAsJsonAsync(
                "/api/v1/inventory/smart-arrangement/apply",
                ApplySmartArrangementBody(planId!));

            applyResponse.StatusCode.Should().Be(HttpStatusCode.OK);
            var applied = await applyResponse.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
            applied.GetProperty("planId").GetString().Should().Be(planId);
            applied.GetProperty("movedInstrumentCount").GetInt32()
                .Should().Be(preview.GetProperty("moveCount").GetInt32());
            applied.GetProperty("updatedLocationCount").GetInt32()
                .Should().Be(preview.GetProperty("locationUpdateCount").GetInt32());
        }
        finally
        {
            await using var restoreScope = _factory.Services.CreateAsyncScope();
            var restoreDb = restoreScope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
            var locations = await restoreDb.WarehouseLocations
                .Where(location => originalLocations.Keys.Contains(location.LocationId))
                .ToListAsync();
            foreach (var location in locations)
            {
                (location.Zone, location.Aisle) = originalLocations[location.LocationId];
            }

            var instruments = await restoreDb.Instruments
                .Where(instrument => originalInstrumentLocations.Keys.Contains(instrument.InstrumentId))
                .ToListAsync();
            foreach (var instrument in instruments)
            {
                instrument.LocationId = originalInstrumentLocations[instrument.InstrumentId];
            }
            await restoreDb.SaveChangesAsync();
        }
    }

    [Fact]
    public async Task SmartArrangement_ApplyReturns409_WhenWarehouseChangedAfterPreview()
    {
        if (Skip)
            return;

        var previewResponse = await ManagerClient()
            .GetAsync("/api/v1/inventory/smart-arrangement/preview");
        previewResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var preview = await previewResponse.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        var planId = preview.GetProperty("planId").GetString()!;

        long changedLocationId;
        string? originalAisle;
        await using (var changeScope = _factory.Services.CreateAsyncScope())
        {
            var changeDb = changeScope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
            var location = await changeDb.WarehouseLocations
                .Where(item => item.IsActive && item.LocationType == "INSTRUMENT")
                .OrderBy(item => item.LocationId)
                .FirstAsync();
            changedLocationId = location.LocationId;
            originalAisle = location.Aisle;
            location.Aisle = $"{location.Aisle}-changed-after-preview";
            await changeDb.SaveChangesAsync();
        }

        try
        {
            var applyResponse = await ManagerClient().PostAsJsonAsync(
                "/api/v1/inventory/smart-arrangement/apply",
                ApplySmartArrangementBody(planId));

            applyResponse.StatusCode.Should().Be(HttpStatusCode.Conflict);
        }
        finally
        {
            await using var restoreScope = _factory.Services.CreateAsyncScope();
            var restoreDb = restoreScope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
            var location = await restoreDb.WarehouseLocations.SingleAsync(item => item.LocationId == changedLocationId);
            location.Aisle = originalAisle;
            await restoreDb.SaveChangesAsync();
        }
    }

    [Fact]
    public async Task Transfer_Returns401_WhenNoTokenIsProvided()
    {
        if (Skip)
            return;

        var response = await _factory.CreateClient().PostAsJsonAsync(
            "/api/v1/inventory/transfer",
            TransferBody(_factory.Seeded.InstrumentId, _factory.Seeded.TargetLocationId));

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Transfer_Returns403_WhenRoleLacksInventoryWrite()
    {
        if (Skip)
            return;

        var response = await ReadOnlyClient().PostAsJsonAsync(
            "/api/v1/inventory/transfer",
            TransferBody(_factory.Seeded.InstrumentId, _factory.Seeded.TargetLocationId));

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task Transfer_AppendsPairedTransactions_AndRelocatesInstrument()
    {
        if (Skip)
            return;

        await _factory.ResetInstrumentAsync();

        // The transaction log is append-only, so rows left by the search and
        // history tests in this class stay in place. Measure the delta rather than
        // the absolute count, otherwise this test would fail depending on test order.
        var before = await CountTransferTransactionsAsync();

        var response = await ManagerClient().PostAsJsonAsync(
            "/api/v1/inventory/transfer",
            TransferBody(_factory.Seeded.InstrumentId, _factory.Seeded.TargetLocationId));

        response.StatusCode.Should().Be(HttpStatusCode.Created);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        body.GetProperty("toLocationId").GetInt64().Should().Be(_factory.Seeded.TargetLocationId);
        body.GetProperty("transferOutTransactionId").GetInt64()
            .Should().NotBe(body.GetProperty("transferInTransactionId").GetInt64());

        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();

        var instrument = await db.Instruments
            .AsNoTracking()
            .SingleAsync(i => i.InstrumentId == _factory.Seeded.InstrumentId);
        instrument.LocationId.Should().Be(_factory.Seeded.TargetLocationId);

        var moves = await db.InventoryTransactions
            .AsNoTracking()
            .Where(t => t.InstrumentId == _factory.Seeded.InstrumentId
                        && t.TransactionType.StartsWith("Transfer"))
            .ToListAsync();
        moves.Should().HaveCount(before + 2);
        moves
            .TakeLast(2)
            .Select(t => t.TransactionType)
            .Should()
            .BeEquivalentTo(new[] { "TransferOut", "TransferIn" });
    }

    private async Task<int> CountTransferTransactionsAsync()
    {
        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
        return await db.InventoryTransactions
            .AsNoTracking()
            .CountAsync(t => t.InstrumentId == _factory.Seeded.InstrumentId
                             && t.TransactionType.StartsWith("Transfer"));
    }

    [Fact]
    public async Task Transfer_ToCurrentLocation_Returns400()
    {
        if (Skip)
            return;

        await _factory.ResetInstrumentAsync();
        var response = await ManagerClient().PostAsJsonAsync(
            "/api/v1/inventory/transfer",
            TransferBody(_factory.Seeded.InstrumentId, _factory.Seeded.OriginLocationId));

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Transfer_UnknownInstrument_Returns404()
    {
        if (Skip)
            return;

        var response = await ManagerClient().PostAsJsonAsync(
            "/api/v1/inventory/transfer",
            TransferBody(999_999, _factory.Seeded.TargetLocationId));

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Transfer_ToOccupiedInstrumentLocation_Returns409WithoutMovingInstrument()
    {
        if (Skip)
            return;

        await _factory.ResetInstrumentAsync();
        long blockerId;
        await using (var setupScope = _factory.Services.CreateAsyncScope())
        {
            var setupDb = setupScope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
            var blocker = new Instrument
            {
                InventoryNumber = $"INS-BLOCKER-{Guid.NewGuid():N}",
                InstrumentTypeId = _factory.Seeded.InstrumentTypeId,
                ModelId = _factory.Seeded.ModelId,
                SerialNumber = $"SN-BLOCKER-{Guid.NewGuid():N}",
                Condition = "Used",
                Status = "Available",
                LocationId = _factory.Seeded.TargetLocationId,
                PurchasePrice = 1000.00m,
                CurrentCostPrice = 1000.00m
            };
            setupDb.Instruments.Add(blocker);
            await setupDb.SaveChangesAsync();
            blockerId = blocker.InstrumentId;
        }

        try
        {
            var response = await ManagerClient().PostAsJsonAsync(
                "/api/v1/inventory/transfer",
                TransferBody(_factory.Seeded.InstrumentId, _factory.Seeded.TargetLocationId));

            response.StatusCode.Should().Be(HttpStatusCode.Conflict);

            await using var verifyScope = _factory.Services.CreateAsyncScope();
            var verifyDb = verifyScope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
            var instrument = await verifyDb.Instruments
                .AsNoTracking()
                .SingleAsync(i => i.InstrumentId == _factory.Seeded.InstrumentId);
            instrument.LocationId.Should().Be(_factory.Seeded.OriginLocationId);
        }
        finally
        {
            await using var cleanupScope = _factory.Services.CreateAsyncScope();
            var cleanupDb = cleanupScope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
            var blocker = await cleanupDb.Instruments.FindAsync(blockerId);
            if (blocker is not null)
            {
                cleanupDb.Instruments.Remove(blocker);
                await cleanupDb.SaveChangesAsync();
            }
        }
    }

    // ---------- adjustment creation ----------

    [Fact]
    public async Task CreateAdjustment_Returns201_WithPendingStatus_AndNoTransaction()
    {
        if (Skip)
            return;

        await _factory.ResetInstrumentAsync();

        // The transaction log is append-only, so rows left by earlier tests stay in
        // place. Measure the delta rather than the absolute count, otherwise this
        // test would fail depending on test order.
        var before = await CountAdjustmentTransactionsAsync();

        var response = await AdjusterClient().PostAsJsonAsync(
            "/api/v1/inventory/adjustments",
            AdjustmentBody(_factory.Seeded.InstrumentId, "Damaged", "Hammer felt torn"));

        response.StatusCode.Should().Be(HttpStatusCode.Created);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        body.GetProperty("status").GetString().Should().Be("Pending");
        body.GetProperty("adjustmentCode").GetString().Should().MatchRegex(@"^ADJ-\d{4,}$");
        body.GetProperty("referenceTransactionId").ValueKind.Should().Be(JsonValueKind.Null);

        // Filing the header must not touch the append-only transaction log.
        (await CountAdjustmentTransactionsAsync()).Should().Be(before);
    }

    private async Task<int> CountAdjustmentTransactionsAsync()
    {
        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
        return await db.InventoryTransactions
            .AsNoTracking()
            .CountAsync(t => t.TransactionType == "Adjustment"
                             && t.InstrumentId == _factory.Seeded.InstrumentId);
    }

    [Fact]
    public async Task CreateAdjustment_Returns400_WhenQuantityIsNotOne()
    {
        if (Skip)
            return;

        var response = await AdjusterClient().PostAsJsonAsync(
            "/api/v1/inventory/adjustments",
            new
            {
                instrumentId = _factory.Seeded.InstrumentId,
                adjustmentType = "Lost",
                quantity = 4,
                reason = "Batched adjustment is not supported in v1"
            });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task CreateAdjustment_Returns400_WhenTypeIsUnknown()
    {
        if (Skip)
            return;

        var response = await AdjusterClient().PostAsJsonAsync(
            "/api/v1/inventory/adjustments",
            AdjustmentBody(_factory.Seeded.InstrumentId, "Stolen", "Not a supported type"));

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task CreateAdjustment_Returns400_WhenReasonIsBlank()
    {
        if (Skip)
            return;

        var response = await AdjusterClient().PostAsJsonAsync(
            "/api/v1/inventory/adjustments",
            AdjustmentBody(_factory.Seeded.InstrumentId, "Lost", "   "));

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task CreateAdjustment_Returns409_WhenOneIsAlreadyPending()
    {
        if (Skip)
            return;

        await _factory.ResetInstrumentAsync();
        await FileAdjustmentAsync(AdjusterClient());

        var response = await AdjusterClient().PostAsJsonAsync(
            "/api/v1/inventory/adjustments",
            AdjustmentBody(_factory.Seeded.InstrumentId, "Lost", "Second pending request"));

        response.StatusCode.Should().Be(HttpStatusCode.Conflict);
    }

    [Fact]
    public async Task GetAdjustments_Returns401_WhenNoTokenIsProvided()
    {
        if (Skip)
            return;

        var response = await _factory.CreateClient().GetAsync("/api/v1/inventory/adjustments");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task GetAdjustments_Returns200_AndFiltersByStatus()
    {
        if (Skip)
            return;

        var pending = await FileAdjustmentAsync(AdjusterClient());

        var response = await ReadOnlyClient().GetAsync(
            $"/api/v1/inventory/adjustments?status=Pending&instrumentId={_factory.Seeded.InstrumentId}");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        body.GetProperty("total").GetInt32().Should().BeGreaterThanOrEqualTo(1);

        var items = body.GetProperty("items").EnumerateArray().ToList();
        items.Should().OnlyContain(i => i.GetProperty("status").GetString() == "Pending");
    }

    [Fact]
    public async Task GetAdjustmentById_Returns404_ForUnknownId()
    {
        if (Skip)
            return;

        var response = await ReadOnlyClient().GetAsync("/api/v1/inventory/adjustments/999999");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    // ---------- approval gate ----------

    [Fact]
    public async Task Approve_Returns403_WhenRoleLacksApprovalPermission()
    {
        if (Skip)
            return;

        await _factory.ResetInstrumentAsync();
        var adjustmentId = await FileAdjustmentAsync(AdjusterClient());

        // The clerk holds inventory.write (it just filed the adjustment) but not
        // inventory.adjustment.approve, so the policy must refuse.
        var response = await AdjusterClient()
            .PostAsync($"/api/v1/inventory/adjustments/{adjustmentId}/approve", null);

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task Approve_Returns409_ForAlreadyRejectedAdjustment()
    {
        if (Skip)
            return;

        await _factory.ResetInstrumentAsync();
        var adjustmentId = await FileAdjustmentAsync(AdjusterClient());

        var reject = await ManagerClient().PostAsJsonAsync(
            $"/api/v1/inventory/adjustments/{adjustmentId}/reject",
            new
            {
                rejectionReason = "Found during recount"
            });
        reject.StatusCode.Should().Be(HttpStatusCode.OK);

        var approve = await ManagerClient()
            .PostAsync($"/api/v1/inventory/adjustments/{adjustmentId}/approve", null);
        approve.StatusCode.Should().Be(HttpStatusCode.Conflict);
    }

    // ---------- approval side effects ----------

    [Fact]
    public async Task Approve_Damaged_AppendsTransaction_AndKeepsInstrumentStatus()
    {
        if (Skip)
            return;

        await _factory.ResetInstrumentAsync();
        var adjustmentId = await FileAdjustmentAsync(AdjusterClient(), "Damaged");

        var response = await ManagerClient()
            .PostAsync($"/api/v1/inventory/adjustments/{adjustmentId}/approve", null);

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        body.GetProperty("status").GetString().Should().Be("Approved");
        body.GetProperty("referenceTransactionId").GetInt64().Should().BeGreaterThan(0);

        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();

        var instrument = await db.Instruments
            .AsNoTracking()
            .SingleAsync(i => i.InstrumentId == _factory.Seeded.InstrumentId);
        instrument.Status.Should().Be("Available");
        instrument.Notes.Should().Contain("Damaged:");

        var transaction = await db.InventoryTransactions
            .AsNoTracking()
            .SingleAsync(t => t.InventoryTransactionId == body.GetProperty("referenceTransactionId").GetInt64());
        transaction.TransactionType.Should().Be("Adjustment");
        transaction.ReferenceType.Should().Be("StockAdjustment");
        transaction.ReferenceId.Should().Be(adjustmentId);
    }

    [Fact]
    public async Task Approve_Lost_ScrapsInstrument_AndIsNotRepeatable()
    {
        if (Skip)
            return;

        await _factory.ResetInstrumentAsync();
        var adjustmentId = await FileAdjustmentAsync(AdjusterClient(), "Lost");

        var first = await ManagerClient()
            .PostAsync($"/api/v1/inventory/adjustments/{adjustmentId}/approve", null);
        first.StatusCode.Should().Be(HttpStatusCode.OK);

        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
        var instrument = await db.Instruments
            .AsNoTracking()
            .SingleAsync(i => i.InstrumentId == _factory.Seeded.InstrumentId);
        instrument.Status.Should().Be("Scrapped");

        // Terminal status: neither a second approval nor a new adjustment is allowed.
        var second = await ManagerClient()
            .PostAsync($"/api/v1/inventory/adjustments/{adjustmentId}/approve", null);
        second.StatusCode.Should().Be(HttpStatusCode.Conflict);

        var another = await AdjusterClient().PostAsJsonAsync(
            "/api/v1/inventory/adjustments",
            AdjustmentBody(_factory.Seeded.InstrumentId, "Lost", "Should not be accepted"));
        another.StatusCode.Should().Be(HttpStatusCode.Conflict);
    }

    [Fact]
    public async Task Reject_Returns200_AndLeavesStockUntouched()
    {
        if (Skip)
            return;

        await _factory.ResetInstrumentAsync();
        var adjustmentId = await FileAdjustmentAsync(AdjusterClient(), "Lost");

        var response = await ManagerClient().PostAsJsonAsync(
            $"/api/v1/inventory/adjustments/{adjustmentId}/reject",
            new
            {
                rejectionReason = "Found in aisle C during the recount"
            });

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        body.GetProperty("status").GetString().Should().Be("Rejected");
        body.GetProperty("rejectionReason").GetString().Should().Contain("aisle C");

        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();

        var instrument = await db.Instruments
            .AsNoTracking()
            .SingleAsync(i => i.InstrumentId == _factory.Seeded.InstrumentId);
        instrument.Status.Should().Be("Available");

        var adjustmentTransactions = await db.InventoryTransactions
            .AsNoTracking()
            .CountAsync(t => t.ReferenceType == "StockAdjustment" && t.ReferenceId == adjustmentId);
        adjustmentTransactions.Should().Be(0);
    }

    [Fact]
    public async Task Reject_Returns400_WhenReasonIsBlank()
    {
        if (Skip)
            return;

        await _factory.ResetInstrumentAsync();
        var adjustmentId = await FileAdjustmentAsync(AdjusterClient());

        var response = await ManagerClient().PostAsJsonAsync(
            $"/api/v1/inventory/adjustments/{adjustmentId}/reject",
            new
            {
                rejectionReason = ""
            });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Reject_Returns403_WhenRoleLacksApprovalPermission()
    {
        if (Skip)
            return;

        await _factory.ResetInstrumentAsync();
        var adjustmentId = await FileAdjustmentAsync(AdjusterClient());

        var response = await AdjusterClient().PostAsJsonAsync(
            $"/api/v1/inventory/adjustments/{adjustmentId}/reject",
            new
            {
                rejectionReason = "Not my call"
            });

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    // ---------- transaction search (specs/api-contracts.md §4.4) ----------

    [Fact]
    public async Task GetTransactions_Returns401_WhenNoTokenIsProvided()
    {
        if (Skip)
            return;

        var response = await _factory.CreateClient().GetAsync("/api/v1/inventory/transactions");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task GetTransactions_Returns403_WhenRoleLacksInventoryRead()
    {
        if (Skip)
            return;

        // A JWT whose role holds no inventory permission proves the
        // PermissionPolicyProvider gate without adding another fixture role.
        var response = await _factory.CreateAuthenticatedClient(
                _factory.Seeded.AdjusterUserId, "ROLE_WITHOUT_INVENTORY_PERMISSIONS")
            .GetAsync("/api/v1/inventory/transactions");

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task GetTransactions_Returns200_AndOnlyRowsOfTheRequestedInstrument()
    {
        if (Skip)
            return;

        await _factory.ResetInstrumentAsync();
        // Produce a known movement for the seeded instrument, then look it up.
        await ManagerClient().PostAsJsonAsync(
            "/api/v1/inventory/transfer",
            TransferBody(_factory.Seeded.InstrumentId, _factory.Seeded.TargetLocationId));

        var response = await ReadOnlyClient().GetAsync(
            $"/api/v1/inventory/transactions?instrumentId={_factory.Seeded.InstrumentId}&pageSize=100");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        var items = body.GetProperty("items").EnumerateArray().ToList();
        items.Should().NotBeEmpty();
        items.Should().OnlyContain(i => i.GetProperty("instrumentId").GetInt64() == _factory.Seeded.InstrumentId);

        // Navigation is projected to display codes, not just raw ids.
        var transferOut = items.First(i => i.GetProperty("transactionType").GetString() == "TransferOut");
        transferOut.GetProperty("fromLocationCode").GetString().Should().Be("A-01");
        transferOut.GetProperty("toLocationId").ValueKind.Should().Be(JsonValueKind.Null);
        transferOut.GetProperty("performedByUsername").GetString().Should().Be("wh.manager");
    }

    [Fact]
    public async Task GetTransactions_FiltersByTypeAndDateWindow()
    {
        if (Skip)
            return;

        await _factory.ResetInstrumentAsync();
        await ManagerClient().PostAsJsonAsync(
            "/api/v1/inventory/transfer",
            TransferBody(_factory.Seeded.InstrumentId, _factory.Seeded.TargetLocationId));

        var byType = await ReadOnlyClient().GetAsync(
            $"/api/v1/inventory/transactions?instrumentId={_factory.Seeded.InstrumentId}&type=TransferIn");
        byType.StatusCode.Should().Be(HttpStatusCode.OK);
        var typedItems = (await byType.Content.ReadFromJsonAsync<JsonElement>(JsonOptions))
            .GetProperty("items")
                .EnumerateArray()
                .ToList();
        typedItems.Should().NotBeEmpty();
        typedItems.Should().OnlyContain(i => i.GetProperty("transactionType").GetString() == "TransferIn");

        // A window that ends before the transfer was written must exclude it.
        var pastWindow = await ReadOnlyClient().GetAsync(
            $"/api/v1/inventory/transactions?instrumentId={_factory.Seeded.InstrumentId}" +
            "&from=2000-01-01T00:00:00Z&to=2000-01-02T00:00:00Z");
        pastWindow.StatusCode.Should().Be(HttpStatusCode.OK);
        var windowBody = await pastWindow.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        windowBody.GetProperty("total").GetInt32().Should().Be(0);
        windowBody.GetProperty("items").EnumerateArray().Should().BeEmpty();
    }

    [Fact]
    public async Task GetTransactions_ClampsPageSizeAboveTheCap()
    {
        if (Skip)
            return;

        var response = await ReadOnlyClient()
            .GetAsync("/api/v1/inventory/transactions?page=0&pageSize=9999");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        body.GetProperty("page").GetInt32().Should().Be(1);
        body.GetProperty("pageSize").GetInt32().Should().Be(100);
    }

    [Fact]
    public async Task GetTransactions_UnknownType_Returns200WithEmptyPage()
    {
        if (Skip)
            return;

        // transactionType is deliberately not whitelisted, so an unknown value is
        // a valid search that matches nothing — not a 400. This is what keeps the
        // pre-existing RECEIVE/TRANSFER rows in docs/SPEC/database.md §30 findable.
        var response = await ReadOnlyClient()
            .GetAsync("/api/v1/inventory/transactions?type=RECEIVE");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        body.GetProperty("items").EnumerateArray().Should().BeEmpty();
    }

    // ---------- instrument history (FE1.2 UC-06, specs/api-contracts.md §3.5) ----------

    [Fact]
    public async Task GetInstrumentHistory_Returns401_WhenNoTokenIsProvided()
    {
        if (Skip)
            return;

        var response = await _factory.CreateClient()
            .GetAsync($"/api/v1/instruments/{_factory.Seeded.InstrumentId}/history");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task GetInstrumentHistory_Returns200_WithAscendingTimeline()
    {
        if (Skip)
            return;

        await _factory.ResetInstrumentAsync();
        // The log is append-only, so measure the delta rather than the absolute
        // count — earlier tests in this class have already moved the instrument.
        var before = await CountTransactionsAsync(_factory.Seeded.InstrumentId);

        await ManagerClient().PostAsJsonAsync(
            "/api/v1/inventory/transfer",
            TransferBody(_factory.Seeded.InstrumentId, _factory.Seeded.TargetLocationId));

        var response = await ReadOnlyClient()
            .GetAsync($"/api/v1/instruments/{_factory.Seeded.InstrumentId}/history");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var entries = (await response.Content.ReadFromJsonAsync<JsonElement>(JsonOptions))
            .EnumerateArray()
                .ToList();

        entries.Count.Should().BeGreaterThan(before);
        entries
            .Select(e => e.GetProperty("occurredAt").GetDateTime())
            .Should()
                .BeInAscendingOrder();

        // The paired transfer shows up as a chronological out-then-in pair.
        entries
            .Select(e => e.GetProperty("transactionType").GetString())
            .Should()
                .ContainInOrder("TransferOut", "TransferIn");
    }

    [Fact]
    public async Task GetInstrumentHistory_UnknownInstrument_Returns404()
    {
        if (Skip)
            return;

        var response = await ReadOnlyClient().GetAsync("/api/v1/instruments/999999/history");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        body.GetProperty("error").GetProperty("message").GetString().Should().Contain("999999");
    }

    [Fact]
    public async Task GetInstrumentHistory_InstrumentWithoutMovements_Returns200Empty()
    {
        if (Skip)
            return;

        long freshInstrumentId;
        await using (var scope = _factory.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();

            // A brand-new instrument has never moved, which is a valid state: the
            // timeline is empty, not missing.
            var fresh = new PianoBeauty.Domain.Entities.Instrument
            {
                InventoryNumber = "INS-TEST-HISTORY-0001",
                InstrumentTypeId = _factory.Seeded.InstrumentTypeId,
                ModelId = _factory.Seeded.ModelId,
                Condition = "Used",
                Status = "Available",
                LocationId = _factory.Seeded.OriginLocationId
            };
            db.Instruments.Add(fresh);
            await db.SaveChangesAsync();
            freshInstrumentId = fresh.InstrumentId;
        }

        var response = await ReadOnlyClient()
            .GetAsync($"/api/v1/instruments/{freshInstrumentId}/history");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        (await response.Content.ReadFromJsonAsync<JsonElement>(JsonOptions))
            .EnumerateArray().Should().BeEmpty();
    }

    private async Task<int> CountTransactionsAsync(long instrumentId)
    {
        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
        return await db.InventoryTransactions
            .AsNoTracking()
            .CountAsync(t => t.InstrumentId == instrumentId);
    }
}
