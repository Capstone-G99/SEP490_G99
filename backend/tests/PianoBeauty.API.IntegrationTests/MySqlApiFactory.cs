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
public sealed class MySqlApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    private const string MySqlImage = "mysql:8.0";
    private const string RootPassword = "test-root-password";
    private const string DatabaseName = "PianoBeautyApiTest";

    private MySqlContainer? _container;

    public bool IsDockerAvailable { get; private set; }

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
        _container = new MySqlBuilder()
            .WithImage(MySqlImage)
            .WithDatabase(DatabaseName)
            .WithUsername("root")
            .WithPassword(RootPassword)
            .Build();

        try
        {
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
    /// Applies the production migrations and seeds the minimum reference data the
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
        await context.Database.MigrateAsync();

        // Idempotent seeding: the container is fresh per class, but a retried
        // MigrateAsync must not duplicate rows.
        if (await context.Permissions.AnyAsync())
        {
            return;
        }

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
        context.Permissions.AddRange(inventoryRead, inventoryWrite);
        await context.SaveChangesAsync();

        var managerRole = new Role { RoleCode = "WAREHOUSE_MANAGER", RoleName = "Warehouse Manager" };
        var readOnlyRole = new Role { RoleCode = "WAREHOUSE_STAFF", RoleName = "Warehouse Staff" };
        context.Roles.AddRange(managerRole, readOnlyRole);
        await context.SaveChangesAsync();

        context.RolePermissions.AddRange(
            new RolePermission
            {
                RoleId = managerRole.RoleId,
                PermissionId = inventoryRead.PermissionId
            },
            new RolePermission
            {
                RoleId = managerRole.RoleId,
                PermissionId = inventoryWrite.PermissionId
            },
            new RolePermission
            {
                RoleId = readOnlyRole.RoleId,
                PermissionId = inventoryRead.PermissionId
            });
        await context.SaveChangesAsync();

        var managerUser = new User
        {
            Username = "wh.manager",
            Email = "wh.manager@pianobeauty.local",
            PasswordHash = "!not-a-real-hash-tests-sign-their-own-jwt!",
            FullName = "Warehouse Manager",
            RoleId = managerRole.RoleId,
            IsActive = true
        };
        var readOnlyUser = new User
        {
            Username = "wh.staff",
            Email = "wh.staff@pianobeauty.local",
            PasswordHash = "!not-a-real-hash-tests-sign-their-own-jwt!",
            FullName = "Warehouse Staff",
            RoleId = readOnlyRole.RoleId,
            IsActive = true
        };
        context.Users.AddRange(managerUser, readOnlyUser);
        await context.SaveChangesAsync();

        var warehouse = new Warehouse
        {
            WarehouseCode = "WH-MAIN",
            WarehouseName = "Main Warehouse",
            Status = "Active"
        };
        var supplier = new Supplier
        {
            SupplierCode = "SUP-TEST",
            SupplierName = "Test Supplier",
            Status = "Active"
        };
        var instrumentType = new InstrumentType
        {
            TypeCode = "TYPE-PIANO",
            TypeName = "Grand Piano",
            IsActive = true
        };
        var brand = new Brand
        {
            BrandCode = "BRAND-TEST",
            BrandName = "Test Brand",
            IsActive = true
        };
        context.Warehouses.Add(warehouse);
        context.Suppliers.Add(supplier);
        context.InstrumentTypes.Add(instrumentType);
        context.Brands.Add(brand);
        await context.SaveChangesAsync();

        var model = new InstrumentModel
        {
            ModelName = "Test Model C1",
            InstrumentTypeId = instrumentType.InstrumentTypeId,
            BrandId = brand.BrandId,
            IsActive = true
        };
        context.InstrumentModels.Add(model);
        await context.SaveChangesAsync();

        Seeded = new SeededIds
        {
            ManagerUserId = managerUser.UserId,
            ReadOnlyUserId = readOnlyUser.UserId,
            WarehouseId = warehouse.WarehouseId,
            SupplierId = supplier.SupplierId,
            InstrumentTypeId = instrumentType.InstrumentTypeId,
            ModelId = model.ModelId
        };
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
    public long ManagerUserId { get; init; }
    public long ReadOnlyUserId { get; init; }
    public long WarehouseId { get; init; }
    public long SupplierId { get; init; }
    public long InstrumentTypeId { get; init; }
    public long ModelId { get; init; }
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
