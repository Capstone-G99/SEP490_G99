using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Threading.Tasks;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.SpareParts.DTOs;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.IntegrationTests;

/// <summary>
/// HTTP-level integration tests for <c>SparePartsController</c>, exercising
/// the full pipeline (routing, MediatR, FluentValidation, JWT, RolePermissions)
/// against a real MySQL 8 container.
///
/// Reuses <see cref="MySqlApiFactory"/> so the same container serves both the
/// receiving and the spare-parts test classes, but the spare-parts endpoints
/// require <c>master-data.read</c> / <c>master-data.write</c> which the seeded
/// roles do not carry — so a fresh <see cref="SeedAsync"/> runs first that
/// adds those permissions to the existing WAREHOUSE_MANAGER role.
///
/// All tests early-return when Docker is unavailable (same convention as the
/// receiving suite) so the run stays green on machines without a Docker
/// daemon.
/// </summary>
[Collection(SparePartsApiCollection.Name)]
public sealed class SparePartsEndpointsTests : IAsyncLifetime
{
    private const string ManagerRole = "WAREHOUSE_MANAGER";

    private static readonly JsonSerializerOptions JsonOptions =
        new(JsonSerializerDefaults.Web);

    private readonly MySqlApiFactory _factory;

    public SparePartsEndpointsTests(MySqlApiFactory factory)
    {
        _factory = factory;
    }

    public async Task InitializeAsync()
    {
        if (_factory.IsDockerAvailable)
        {
            await _factory.SeedAsync();
            await AddMasterDataPermissionsAsync();
        }
    }

    public Task DisposeAsync() => Task.CompletedTask;

    private bool Skip => !_factory.IsDockerAvailable;

    private HttpClient ManagerClient() =>
        _factory.CreateAuthenticatedClient(_factory.Seeded.ManagerUserId, ManagerRole);

    private static string UniqueCode() => $"SP-IT-{Guid.NewGuid():N}".Substring(0, 20);

    private static object CreateBody(
        string partCode,
        int stock = 5,
        int threshold = 10,
        decimal price = 99.99m) => new
    {
        partCode,
        partName = "Integration test part",
        description = "Seeded by SparePartsEndpointsTests",
        category = "Test",
        unit = "pcs",
        stockQuantity = stock,
        minStockThreshold = threshold,
        unitPrice = price
    };

    /// <summary>
    /// Grants the existing WAREHOUSE_MANAGER role the two master-data
    /// permissions the spare-parts endpoints demand. Idempotent: re-runs are
    /// safe because the helper only inserts rows that do not exist yet.
    /// </summary>
    private async Task AddMasterDataPermissionsAsync()
    {
        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();

        var masterRead = await db.Permissions
            .FirstOrDefaultAsync(p => p.PermissionCode == PermissionCodes.MasterDataRead);
        if (masterRead is null)
        {
            masterRead = new PianoBeauty.Domain.Entities.Permission
            {
                PermissionCode = PermissionCodes.MasterDataRead,
                PermissionName = "Read master data",
                Description = "Read spare-part catalogue and other master data"
            };
            db.Permissions.Add(masterRead);
        }

        var masterWrite = await db.Permissions
            .FirstOrDefaultAsync(p => p.PermissionCode == PermissionCodes.MasterDataWrite);
        if (masterWrite is null)
        {
            masterWrite = new PianoBeauty.Domain.Entities.Permission
            {
                PermissionCode = PermissionCodes.MasterDataWrite,
                PermissionName = "Write master data",
                Description = "Create, update, delete spare-part catalogue entries"
            };
            db.Permissions.Add(masterWrite);
        }
        await db.SaveChangesAsync();

        var managerRole = await db.Roles
            .FirstOrDefaultAsync(r => r.RoleCode == ManagerRole);
        if (managerRole is null)
        {
            return;
        }

        var existingCodes = await db.RolePermissions
            .Where(rp => rp.RoleId == managerRole.RoleId)
            .Join(
                db.Permissions,
                rp => rp.PermissionId,
                p => p.PermissionId,
                (rp, p) => p.PermissionCode)
            .ToListAsync();

        foreach (var permission in new[] { masterRead, masterWrite })
        {
            if (!existingCodes.Contains(permission.PermissionCode))
            {
                db.RolePermissions.Add(new PianoBeauty.Domain.Entities.RolePermission
                {
                    RoleId = managerRole.RoleId,
                    PermissionId = permission.PermissionId
                });
            }
        }
        await db.SaveChangesAsync();
    }

    // ---------- end-to-end CRUD ----------

    [Fact]
    public async Task SparePartsCrud_CreateReadUpdateDelete_FullLifecycle()
    {
        if (Skip)
            return;

        var client = ManagerClient();
        var code = UniqueCode();

        // CREATE
        var createResponse = await client.PostAsJsonAsync(
            "/api/v1/spare-parts", CreateBody(code, stock: 3, threshold: 10, price: 199.50m));
        createResponse.StatusCode.Should().Be(HttpStatusCode.Created);
        var created = await createResponse.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        var id = created.GetProperty("sparePartId").GetInt64();
        created.GetProperty("partCode").GetString().Should().Be(code);
        created.GetProperty("isBelowThreshold").GetBoolean().Should().BeTrue();
        created.GetProperty("stockQuantity").GetInt32().Should().Be(3);

        // READ single
        var getResponse = await client.GetAsync($"/api/v1/spare-parts/{id}");
        getResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var fetched = await getResponse.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        fetched.GetProperty("sparePartId").GetInt64().Should().Be(id);
        fetched.GetProperty("partName").GetString().Should().Be("Integration test part");

        // READ list — newly created part must appear.
        var listResponse = await client.GetAsync("/api/v1/spare-parts?search=Integration");
        listResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var listed = await listResponse.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        listed.EnumerateArray()
            .Any(p => p.GetProperty("sparePartId").GetInt64() == id)
            .Should().BeTrue();

        // UPDATE
        var updateResponse = await client.PutAsJsonAsync($"/api/v1/spare-parts/{id}",
            new
            {
                unitPrice = 249.99m,
                minStockThreshold = 2
            });
        updateResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var updated = await updateResponse.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        updated.GetProperty("unitPrice").GetDecimal().Should().Be(249.99m);
        updated.GetProperty("minStockThreshold").GetInt32().Should().Be(2);
        // After the update stock 3 > new threshold 2, so the part is no
        // longer below its threshold.
        updated.GetProperty("isBelowThreshold").GetBoolean().Should().BeFalse();

        // DELETE
        var deleteResponse = await client.DeleteAsync($"/api/v1/spare-parts/{id}");
        deleteResponse.StatusCode.Should().Be(HttpStatusCode.NoContent);

        // GET after delete must 404.
        var getAfterDelete = await client.GetAsync($"/api/v1/spare-parts/{id}");
        getAfterDelete.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Create_ReturnsConflict_WhenPartCodeAlreadyExists()
    {
        if (Skip)
            return;

        var client = ManagerClient();
        var code = UniqueCode();

        var first = await client.PostAsJsonAsync(
            "/api/v1/spare-parts", CreateBody(code, stock: 1, threshold: 5));
        first.StatusCode.Should().Be(HttpStatusCode.Created);

        var second = await client.PostAsJsonAsync(
            "/api/v1/spare-parts", CreateBody(code, stock: 1, threshold: 5));
        second.StatusCode.Should().Be(HttpStatusCode.Conflict,
            "the handler returns 409 when the part code is already taken");
    }

    [Fact]
    public async Task GetAll_BelowThresholdFilter_OnlyReturnsPartsAtOrBelowThreshold()
    {
        if (Skip)
            return;

        var client = ManagerClient();
        var lowCode = UniqueCode();
        var okCode = UniqueCode();

        // belowThreshold=true: stock 1 < threshold 50 → must appear
        var lowResponse = await client.PostAsJsonAsync(
            "/api/v1/spare-parts", CreateBody(lowCode, stock: 1, threshold: 50));
        lowResponse.StatusCode.Should().Be(HttpStatusCode.Created);

        // belowThreshold=true: stock 100 > threshold 5 → must NOT appear
        var okResponse = await client.PostAsJsonAsync(
            "/api/v1/spare-parts", CreateBody(okCode, stock: 100, threshold: 5));
        okResponse.StatusCode.Should().Be(HttpStatusCode.Created);

        var filtered = await client.GetAsync("/api/v1/spare-parts?belowThreshold=true&search=Integration");
        filtered.StatusCode.Should().Be(HttpStatusCode.OK);
        var items = await filtered.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        var codes = items
            .EnumerateArray()
            .Select(p => p.GetProperty("partCode").GetString())
            .ToList();

        codes.Should().Contain(lowCode, "stock 1 is below threshold 50");
        codes.Should().NotContain(okCode, "stock 100 is above threshold 5");
    }
}

/// <summary>
/// Reuses the same MySQL container as <see cref="ReceivingApiCollection"/> so
/// the test class does not pay the container-startup cost twice, but
/// serialises the spare-parts tests independently of the receiving suite so
/// they can run in any order.
/// </summary>
[CollectionDefinition(Name, DisableParallelization = true)]
public sealed class SparePartsApiCollection : ICollectionFixture<MySqlApiFactory>
{
    public const string Name = "SparePartsApi";
}
