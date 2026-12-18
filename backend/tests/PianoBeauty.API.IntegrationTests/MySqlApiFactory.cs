using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Security.Claims;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;
using Testcontainers.MySql;
using System.IdentityModel.Tokens.Jwt;

namespace PianoBeauty.API.IntegrationTests;

/// <summary>
/// Boots <see cref="Program"/> against a real MySQL 8 container instead of the
/// in-memory provider used by <see cref="ApiFactory"/>.
///
/// The receiving endpoints need a real relational provider because
/// <c>InspectReceivingRecordCommandHandler</c> relies on
/// <c>UnitOfWork.BeginTransactionAsync</c>, explicit transactions and MySQL
/// <c>utf8mb4_unicode_ci</c> collation — none of which the EF in-memory store
/// supports. Using the real engine also lets the tests assert on rows that were
/// actually committed (Instrument + InventoryTransaction).
///
/// The container is started once per test class; when Docker is unavailable
/// <see cref="IsDockerAvailable"/> is false and every test early-returns so the
/// suite stays green on machines without Docker (same convention as
/// <c>Infrastructure.IntegrationTests</c>).
/// </summary>
public class MySqlApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    private const string MySqlImage = "mysql:8.0";
    private const string RootPassword = "test-root-password";
    private const string DatabaseName = "PianoBeautyApiTest";

    private MySqlContainer? _container;

    public bool IsDockerAvailable
    {
        get; private set;
    }
    protected virtual bool UseCurrentSchema => false;

    public string ConnectionString { get; private set; } = string.Empty;

    /// <summary>Ids seeded by <see cref="SeedAsync"/> so tests can reference them.</summary>
    public SeededIds Seeded { get; private set; } = new();

    static MySqlApiFactory()
    {
        // Program.cs reads Jwt:Secret in its top-level statements BEFORE
        // WebApplicationFactory.ConfigureAppConfiguration can run, so the secret
        // has to exist as an environment variable at process start.
        Environment.SetEnvironmentVariable("Jwt__Secret", ApiFactory.TestJwtSecret);
        Environment.SetEnvironmentVariable("Jwt__Issuer", "PianoBeautyTest");
        Environment.SetEnvironmentVariable("Jwt__Audience", "PianoBeautyTest.API");
    }

    public async Task InitializeAsync()
    {
        // Build() itself probes the Docker endpoint and throws when the daemon is
        // unreachable, so it has to sit inside the try: otherwise IsDockerAvailable
        // is never set to false and every test in the class fails instead of
        // skipping (see the class-level doc contract).
        try
        {
            var mysql = new MySqlBuilder()
                .WithImage(MySqlImage)
                .WithDatabase(DatabaseName)
                .WithUsername("root")
                .WithPassword(RootPassword);
            if (UseCurrentSchema)
                mysql = mysql.WithCommand("--lower-case-table-names=1");
            _container = mysql.Build();

            await _container.StartAsync();
            IsDockerAvailable = true;
            ConnectionString = _container.GetConnectionString();
        }
        catch (Exception ex)
        {
            // Docker daemon unreachable (CI without Docker, dev laptop with
            // Docker Desktop stopped, Windows without npipe access). Probing
            // the daemon first with a hand-rolled HTTP ping is unreliable
            // because Docker Desktop on Windows only exposes a named pipe, so
            // starting the container is the only trustworthy probe.
            IsDockerAvailable = false;
            Console.Error.WriteLine(
                $"[MySqlApiFactory] Container failed to start, receiving tests will skip. " +
                $"Reason: {ex.GetType().Name}: {ex.Message}");
        }

        if (IsDockerAvailable && UseCurrentSchema)
        {
            // Program's startup checks reference the application tables.
            // Prepare the isolated database before WebApplicationFactory starts it.
            var options = new DbContextOptionsBuilder<PianoBeautyDbContext>()
                .UseMySql(ConnectionString, ServerVersion.AutoDetect(ConnectionString)).Options;
            await using var db = new PianoBeautyDbContext(options);
            await db.Database.EnsureCreatedAsync();
        }
    }

    public new async Task DisposeAsync()
    {
        if (_container is not null)
        {
            await _container.StopAsync();
            await _container.DisposeAsync();
        }
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");

        builder.ConfigureServices(services =>
        {
            // Drop the production MySQL registration so the container connection
            // can replace it below.
            foreach (var descriptor in services
                .Where(d => d.ServiceType == typeof(PianoBeautyDbContext)
                            || d.ServiceType == typeof(DbContextOptions<PianoBeautyDbContext>))
                .ToList())
            {
                services.Remove(descriptor);
            }

            services.AddDbContext<PianoBeautyDbContext>(options =>
            {
                options.UseMySql(
                    ConnectionString,
                    ServerVersion.AutoDetect(ConnectionString),
                    mysql => mysql.EnableRetryOnFailure(3, TimeSpan.FromSeconds(5), null));
            });
        });
    }

    /// <summary>
    /// Prepares and seeds the minimum reference data the
    /// receiving workflow needs: permissions, two roles (one with full inventory
    /// rights, one read-only), their users, a warehouse, a supplier, an instrument
    /// type and a model.
    /// </summary>
    public async Task SeedAsync()
    {
        if (!IsDockerAvailable)
        {
            return;
        }

        await using var scope = Services.CreateAsyncScope();
        var context = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
        if (!UseCurrentSchema)
            await context.Database.MigrateAsync();

        // Idempotent seeding: the container is shared by every class in the
        // collection, so each block below is guarded by its own existence check
        // instead of one global "already seeded" flag. A global flag would make
        // the seed depend on the order in which the test classes run.
        if (!await context.Permissions.AnyAsync())
        {
            var inventoryRead = new Permission
            {
                PermissionCode = PermissionCodes.InventoryRead,
                PermissionName = "Read inventory",
                Description = "View receiving records and instruments"
            };
            var inventoryWrite = new Permission
            {
                PermissionCode = PermissionCodes.InventoryWrite,
                PermissionName = "Write inventory",
                Description = "Create receiving records and materialise instruments"
            };
            // Granted to the manager only — WAREHOUSE_STAFF must be refused by the
            // approve/reject endpoints (UC-66, UC-67).
            var inventoryAdjustApprove = new Permission
            {
                PermissionCode = PermissionCodes.InventoryAdjustApprove,
                PermissionName = "Approve stock adjustments",
                Description = "Approve or reject one-off stock adjustments"
            };
            context.Permissions.AddRange(inventoryRead, inventoryWrite, inventoryAdjustApprove);
            await context.SaveChangesAsync();
        }

        var inventoryReadPermission = await context.Permissions
            .SingleAsync(p => p.PermissionCode == PermissionCodes.InventoryRead);
        var inventoryWritePermission = await context.Permissions
            .SingleAsync(p => p.PermissionCode == PermissionCodes.InventoryWrite);
        var inventoryAdjustApprovePermission = await context.Permissions
            .SingleAsync(p => p.PermissionCode == PermissionCodes.InventoryAdjustApprove);

        async Task<Role> EnsureRoleAsync(string roleCode, string roleName)
        {
            var role = await context.Roles.SingleOrDefaultAsync(r => r.RoleCode == roleCode);
            if (role is null)
            {
                role = new Role { RoleCode = roleCode, RoleName = roleName };
                context.Roles.Add(role);
                await context.SaveChangesAsync();
            }
            return role;
        }

        async Task EnsureRolePermissionsAsync(Role role, params Permission[] permissions)
        {
            foreach (var permission in permissions)
            {
                var exists = await context.RolePermissions.AnyAsync(rp =>
                    rp.RoleId == role.RoleId && rp.PermissionId == permission.PermissionId);
                if (!exists)
                {
                    context.RolePermissions.Add(new RolePermission
                    {
                        RoleId = role.RoleId,
                        PermissionId = permission.PermissionId
                    });
                }
            }
            await context.SaveChangesAsync();
        }

        var managerRole = await EnsureRoleAsync("WAREHOUSE_MANAGER", "Warehouse Manager");
        var readOnlyRole = await EnsureRoleAsync("WAREHOUSE_STAFF", "Warehouse Staff");
        // Fixture-only role: stands in for the warehouse staff who may FILE an
        // adjustment (inventory.write) but still need a manager to approve it
        // (specs/user-roles.md §4 — "Stock Discrepancy / Approve Stock
        // Adjustment" is Full for WAREHOUSE_MANAGER only). It exists purely to
        // prove the approve gate is role-based, so it is not part of the
        // production role set in AGENT.md §3.
        var adjusterRole = await EnsureRoleAsync("WAREHOUSE_CLERK", "Warehouse Clerk");
        // UC-58A fixture roles: the Business Owner who creates/assigns placement
        // tasks, and a legacy STAFF member who executes them. The legacy code is
        // used on purpose — the backend keeps accepting it during the role
        // migration, and it keeps the seeded WAREHOUSE_STAFF role free of
        // inventory.write (which InventoryEndpointsTests relies on).
        var ownerRole = await EnsureRoleAsync("BUSINESS_OWNER", "Business Owner");
        var placementStaffRole = await EnsureRoleAsync("STAFF", "Warehouse Staff (legacy)");

        await EnsureRolePermissionsAsync(
            managerRole,
            inventoryReadPermission,
                inventoryWritePermission,
                inventoryAdjustApprovePermission);
        await EnsureRolePermissionsAsync(readOnlyRole, inventoryReadPermission);
        // Clerk files adjustments but cannot approve them.
        await EnsureRolePermissionsAsync(adjusterRole, inventoryReadPermission, inventoryWritePermission);
        // The Business Owner creates and assigns placement tasks (UC-58A).
        await EnsureRolePermissionsAsync(ownerRole, inventoryReadPermission, inventoryWritePermission);
        // The assigned staff member starts, confirms and completes the task.
        await EnsureRolePermissionsAsync(placementStaffRole, inventoryReadPermission, inventoryWritePermission);

        async Task<User> EnsureUserAsync(
            string username,
            string email,
            string fullName,
            Role role)
        {
            var user = await context.Users.SingleOrDefaultAsync(u => u.Username == username);
            if (user is null)
            {
                user = new User
                {
                    Username = username,
                    Email = email,
                    PasswordHash = "!not-a-real-hash-tests-sign-their-own-jwt!",
                    FullName = fullName,
                    RoleId = role.RoleId,
                    IsActive = true
                };
                context.Users.Add(user);
                await context.SaveChangesAsync();
            }
            return user;
        }

        var managerUser = await EnsureUserAsync(
            "wh.manager", "wh.manager@pianobeauty.local", "Warehouse Manager", managerRole);
        var readOnlyUser = await EnsureUserAsync(
            "wh.staff", "wh.staff@pianobeauty.local", "Warehouse Staff", readOnlyRole);
        var adjusterUser = await EnsureUserAsync(
            "wh.clerk", "wh.clerk@pianobeauty.local", "Warehouse Clerk", adjusterRole);
        var ownerUser = await EnsureUserAsync(
            "business.owner", "business.owner@pianobeauty.local", "Business Owner", ownerRole);
        var placementStaffUser = await EnsureUserAsync(
            "placement.staff",
                "placement.staff@pianobeauty.local",
                "Placement Staff",
                placementStaffRole);

        var supplier = await context.Suppliers.SingleOrDefaultAsync(s => s.SupplierCode == "SUP-TEST");
        if (supplier is null)
        {
            supplier = new Supplier
            {
                SupplierCode = "SUP-TEST",
                SupplierName = "Test Supplier",
                Status = "Active"
            };
            context.Suppliers.Add(supplier);
        }

        var instrumentType = await context.InstrumentTypes.SingleOrDefaultAsync(t => t.TypeName == "Grand Piano");
        if (instrumentType is null)
        {
            instrumentType = new InstrumentType
            {
                TypeName = "Grand Piano",
                IsActive = true
            };
            context.InstrumentTypes.Add(instrumentType);
        }

        var brand = await context.Brands.SingleOrDefaultAsync(b => b.BrandName == "Test Brand");
        if (brand is null)
        {
            brand = new Brand
            {
                BrandName = "Test Brand",
                IsActive = true
            };
            context.Brands.Add(brand);
        }
        await context.SaveChangesAsync();

        var model = await context.InstrumentModels
            .SingleOrDefaultAsync(m => m.ModelName == "Test Model C1");
        if (model is null)
        {
            model = new InstrumentModel
            {
                ModelName = "Test Model C1",
                InstrumentTypeId = instrumentType.InstrumentTypeId,
                BrandId = brand.BrandId,
                IsActive = true
            };
            context.InstrumentModels.Add(model);
        }
        await context.SaveChangesAsync();

        var originLocation = await context.WarehouseLocations
            .SingleOrDefaultAsync(l => l.LocationCode == "A-01");
        if (originLocation is null)
        {
            originLocation = new WarehouseLocation
            {
                LocationCode = "A-01",
                LocationName = "Main warehouse aisle A",
                IsActive = true
            };
            context.WarehouseLocations.Add(originLocation);
        }

        var targetLocation = await context.WarehouseLocations
            .SingleOrDefaultAsync(l => l.LocationCode == "S-01");
        if (targetLocation is null)
        {
            targetLocation = new WarehouseLocation
            {
                LocationCode = "S-01",
                LocationName = "Service floor staging",
                IsActive = true
            };
            context.WarehouseLocations.Add(targetLocation);
        }
        await context.SaveChangesAsync();

        // A free instrument parked at the origin location: the transfer test moves
        // it, and the adjustment tests operate on it. Each test resets its status
        // so ordering inside the class does not matter.
        var instrument = await context.Instruments
            .SingleOrDefaultAsync(i => i.InventoryNumber == "INS-TEST-0001");
        if (instrument is null)
        {
            instrument = new Instrument
            {
                InventoryNumber = "INS-TEST-0001",
                InstrumentTypeId = instrumentType.InstrumentTypeId,
                ModelId = model.ModelId,
                SerialNumber = "SN-TEST-0001",
                Condition = "Used",
                Status = "Available",
                LocationId = originLocation.LocationId,
                PurchasePrice = 1000.00m,
                CurrentCostPrice = 1000.00m
            };
            context.Instruments.Add(instrument);
        }
        await context.SaveChangesAsync();

        Seeded = new SeededIds
        {
            ManagerUserId = managerUser.UserId,
            ReadOnlyUserId = readOnlyUser.UserId,
            AdjusterUserId = adjusterUser.UserId,
            OwnerUserId = ownerUser.UserId,
            PlacementStaffUserId = placementStaffUser.UserId,
            SupplierId = supplier.SupplierId,
            InstrumentTypeId = instrumentType.InstrumentTypeId,
            ModelId = model.ModelId,
            OriginLocationId = originLocation.LocationId,
            TargetLocationId = targetLocation.LocationId,
            InstrumentId = instrument.InstrumentId
        };
    }

    /// <summary>
    /// Restores the seeded instrument to <c>Available</c> at the origin location and
    /// clears every adjustment filed for it, so each test starts from a known state
    /// regardless of what earlier tests in the class did.
    /// </summary>
    /// <remarks>
    /// Clearing the adjustments matters as much as resetting the instrument:
    /// <c>CreateStockAdjustmentCommandHandler</c> refuses a second <c>Pending</c>
    /// adjustment for the same instrument (409), so a leftover pending header from a
    /// previous test would make every later filing fail. Rows are deleted rather than
    /// transitioned to <c>Rejected</c> so <c>CountForDateAsync</c> — which derives
    /// the <c>ADJ-</c> sequence — starts from a clean slate for the transfer and
    /// approve tests that assert on a fresh code.
    /// </remarks>
    public async Task ResetInstrumentAsync()
    {
        if (!IsDockerAvailable)
        {
            return;
        }

        await using var scope = Services.CreateAsyncScope();
        var context = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();

        var instrument = await context.Instruments
            .SingleAsync(i => i.InstrumentId == Seeded.InstrumentId);

        instrument.Status = "Available";
        instrument.LocationId = Seeded.OriginLocationId;
        instrument.Notes = null;

        // The transaction log is append-only, so the Adjustment rows written by an
        // approval are left in place (that is the point of the invariant) — only
        // the StockAdjustment headers that would block a new filing are removed.
        var pending = await context.StockAdjustments
            .Where(a => a.InstrumentId == Seeded.InstrumentId)
            .ToListAsync();
        context.StockAdjustments.RemoveRange(pending);

        await context.SaveChangesAsync();
    }

    /// <summary>
    /// Builds a client that carries a freshly signed JWT for the given user, so
    /// the authorization pipeline (fallback policy + <c>PermissionPolicyProvider</c>
    /// + <c>RolePermissions</c> lookup) runs exactly as in production.
    /// </summary>
    public HttpClient CreateAuthenticatedClient(long userId, string roleCode)
    {
        var client = CreateClient();
        var token = CreateToken(userId, roleCode);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    private static string CreateToken(long userId, string roleCode)
    {
        var key = new SymmetricSecurityKey(
            System.Text.Encoding.UTF8.GetBytes(ApiFactory.TestJwtSecret));

        var claims = new List<System.Security.Claims.Claim>
        {
            new(JwtRegisteredClaimNames.Sub, userId.ToString()),
            new(ClaimTypes.NameIdentifier, userId.ToString()),
            new(ClaimTypes.Role, roleCode)
        };

        var token = new JwtSecurityToken(
            issuer: "PianoBeautyTest",
            audience: "PianoBeautyTest.API",
            claims: claims,
            expires: DateTime.UtcNow.AddHours(1),
            signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}

/// <summary>Primary keys produced by <see cref="MySqlApiFactory.SeedAsync"/>.</summary>
public sealed class SeededIds
{
    public long ManagerUserId
    {
        get; init;
    }
    public long ReadOnlyUserId
    {
        get; init;
    }
    public long AdjusterUserId
    {
        get; init;
    }

    /// <summary>Business Owner account for owner-only operations.</summary>
    public long OwnerUserId
    {
        get; init;
    }

    /// <summary>Warehouse Staff account with the legacy <c>STAFF</c> role.</summary>
    public long PlacementStaffUserId
    {
        get; init;
    }

    public long SupplierId
    {
        get; init;
    }
    public long InstrumentTypeId
    {
        get; init;
    }
    public long ModelId
    {
        get; init;
    }
    public long OriginLocationId
    {
        get; init;
    }
    public long TargetLocationId
    {
        get; init;
    }
    public long InstrumentId
    {
        get; init;
    }
}

/// <summary>
/// Serialises the receiving integration tests: the MySQL container is a shared,
/// stateful resource and the tests assert on committed rows, so running them
/// concurrently would let one test observe another test's data.
/// </summary>
[CollectionDefinition(Name, DisableParallelization = true)]
public sealed class ReceivingApiCollection : ICollectionFixture<MySqlApiFactory>
{
    public const string Name = "ReceivingApi";
}
