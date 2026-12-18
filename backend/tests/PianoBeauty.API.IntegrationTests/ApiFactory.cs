using System.Net;
using System.Net.Http.Json;
using FluentAssertions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using PianoBeauty.Infrastructure.Persistence;
// Required for the UseInMemoryDatabase extension method on DbContextOptionsBuilder.
using MicrosoftEntityFrameworkCoreInMemory = Microsoft.EntityFrameworkCore;

namespace PianoBeauty.API.IntegrationTests;

/// <summary>
/// Boots <see cref="Program"/> in a real ASP.NET Core test server
/// (Microsoft.AspNetCore.Mvc.Testing) and replaces the production MySQL
/// connection with an in-memory provider. Disables the
/// <see cref="DevelopmentDataSeeder"/> so each test owns its own data.
///
/// Note: in-memory provider cannot validate EF migrations, so this factory
/// is for HTTP-level smoke testing only. Real-database scenarios live in
/// <c>PianoBeauty.Infrastructure.IntegrationTests</c>.
/// </summary>
public sealed class ApiFactory : WebApplicationFactory<Program>
{
    public const string TestJwtSecret = "test-jwt-secret-must-be-at-least-32-chars-long-for-hs256";

    static ApiFactory()
    {
        // Program.cs reads Jwt:Secret in its top-level statements BEFORE
        // WebApplicationFactory.ConfigureAppConfiguration has a chance to run.
        // Setting the env var statically ensures the secret is present at
        // process start, no matter how the host is built.
        Environment.SetEnvironmentVariable("Jwt__Secret", TestJwtSecret);
        Environment.SetEnvironmentVariable("Jwt__Issuer", "PianoBeautyTest");
        Environment.SetEnvironmentVariable("Jwt__Audience", "PianoBeautyTest.API");
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment(TestEnvironment.Name);

        builder.ConfigureServices(services =>
        {
            // Strip the real MySQL DbContext registration so the test
            // factory can replace it with the in-memory provider below.
            RemoveDbContextRegistrations(services);

            // Register a fresh DbContext that uses the in-memory database so
            // the WebApplicationFactory can boot without Docker.
            services.AddDbContext<PianoBeautyDbContext>(options =>
            {
                options.UseInMemoryDatabase("PianoBeautyTestApi");
            });
        });
    }

    private static void RemoveDbContextRegistrations(IServiceCollection services)
    {
        var toRemove = services
            .Where(d =>
                d.ServiceType == typeof(PianoBeautyDbContext)
                || d.ServiceType == typeof(DbContextOptions<PianoBeautyDbContext>))
            .ToList();
        foreach (var descriptor in toRemove)
        {
            services.Remove(descriptor);
        }
    }
}

/// <summary>
/// Stand-in environment constant for tests. Used to keep Program.cs's
/// <c>IsDevelopment()</c> branch from triggering
/// <see cref="DevelopmentDataSeeder"/> during integration runs.
/// </summary>
internal static class TestEnvironment
{
    public const string Name = "Testing";
}
