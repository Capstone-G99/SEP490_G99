using Microsoft.EntityFrameworkCore;
using PianoBeauty.Infrastructure.Persistence;
using Testcontainers.MySql;

namespace PianoBeauty.Infrastructure.IntegrationTests;

/// <summary>
/// Shared xUnit collection fixture that boots a real MySQL 8 container
/// (via Testcontainers) once per test run, applies the migrations from
/// <see cref="PianoBeautyDbContext"/>, and exposes a factory for creating
/// short-lived <see cref="PianoBeautyDbContext"/> instances.
///
/// We deliberately use MySQL 8 (not InMemory) because:
///   - Repository code in KAN-29 and KAN-32 uses
///     <c>Database.CreateExecutionStrategy()</c> + explicit transactions,
///     which InMemory does not support.
///   - Decimal rounding and EF retry semantics differ between providers.
///
/// When Docker is unavailable (CI without docker, dev laptop with Docker
/// Desktop stopped), the fixture reports <see cref="IsDockerAvailable"/>=false
/// and tests are skipped via <see cref="DockerFactAttribute"/> / SkippableFact.
/// </summary>
public sealed class MySqlContainerFixture : IAsyncLifetime
{
    private const string MySqlImage = "mysql:8.0";
    private const string RootPassword = "test-root-password";
    private const string DatabaseName = "PianoBeautyTest";

    private MySqlContainer? _container;

    public bool IsDockerAvailable
    {
        get; private set;
    }

    public string ConnectionString { get; private set; } = string.Empty;

    public async Task InitializeAsync()
    {
        // Probe Docker directly BEFORE handing the container to Testcontainers.
        // Testcontainers 4.x happily returns from StartAsync() even when no
        // Docker daemon is reachable, leaving the container in a half-baked
        // state and producing confusing "connection refused" errors later.
        if (!await IsDockerReachableAsync())
        {
            Console.Error.WriteLine(
                "[MySqlContainerFixture] Docker daemon unreachable, integration tests will skip.");
            IsDockerAvailable = false;
            return;
        }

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
            // Docker daemon went away / container failed to come up.
            Console.Error.WriteLine(
                $"[MySqlContainerFixture] Container failed to start, tests will skip. Reason: {ex.GetType().Name}: {ex.Message}");
            IsDockerAvailable = false;
        }
    }

    private static async Task<bool> IsDockerReachableAsync()
    {
        try
        {
            // Testcontainers exposes a static "IsDockerEnabled" probe via
            // TestcontainersConfig; we use a more portable HTTP check here
            // against the engine API on the default named pipe / port.
            // On Windows + WSL2/Docker Desktop, pinging the API returns 200.
            using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(2) };
            // Linux/WSL: Docker listens on 2375/2376. Try a couple of endpoints.
            foreach (var url in new[] { "http://localhost:2375/_ping", "http://localhost:2376/_ping" })
            {
                try
                {
                    var resp = await http.GetAsync(url);
                    if (resp.IsSuccessStatusCode)
                    {
                        return true;
                    }
                }
                catch
                {
                    // try next endpoint
                }
            }
            return false;
        }
        catch
        {
            return false;
        }
    }

    public async Task DisposeAsync()
    {
        if (_container is not null)
        {
            await _container.StopAsync();
            await _container.DisposeAsync();
        }
    }

    /// <summary>
    /// Builds a fresh <see cref="PianoBeautyDbContext"/> backed by the shared
    /// container. Caller is responsible for disposing the returned instance.
    /// </summary>
    public PianoBeautyDbContext CreateContext()
    {
        var options = new DbContextOptionsBuilder<PianoBeautyDbContext>()
            .UseMySql(
                ConnectionString,
                ServerVersion.AutoDetect(ConnectionString),
                mysql => mysql.EnableRetryOnFailure(3, TimeSpan.FromSeconds(5), null))
            .Options;

        return new PianoBeautyDbContext(options);
    }

    /// <summary>
    /// Runs the EF Core migrator against the container. We use
    /// <see cref="Database.MigrateAsync"/> instead of EnsureCreated because
    /// the production schema lives in Migrations/ and EnsureCreated would
    /// diverge from it.
    /// </summary>
    public async Task MigrateAsync()
    {
        await using var context = CreateContext();
        await context.Database.MigrateAsync();
    }
}

/// <summary>
/// xUnit collection definition that ties every test class which needs MySQL
/// to the same <see cref="MySqlContainerFixture"/> instance — the container
/// is started ONCE for the whole test run, not once per class.
/// </summary>
[CollectionDefinition(Name)]
public sealed class MySqlContainerCollection : ICollectionFixture<MySqlContainerFixture>
{
    public const string Name = "MySqlContainer";

    // Implicit collection fixture usage. Tests opt-in via
    // [Collection(MySqlContainerCollection.Name)].
}
