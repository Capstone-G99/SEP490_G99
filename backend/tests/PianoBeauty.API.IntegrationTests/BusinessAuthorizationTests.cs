using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text;
using Microsoft.IdentityModel.Tokens;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.DependencyInjection;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.IntegrationTests;

public class BusinessAuthorizationTests : IClassFixture<ApiFactory>
{
    private readonly ApiFactory factory;
    public BusinessAuthorizationTests(ApiFactory factory) => this.factory = factory;
    private HttpClient Client(string role)
    {
        var client = factory.CreateClient();
        var token = new JwtSecurityToken(
            "PianoBeautyTest",
            "PianoBeautyTest.API",
            [new Claim(JwtRegisteredClaimNames.Sub, "1"), new Claim(ClaimTypes.Role, role)],
                expires: DateTime.UtcNow.AddMinutes(5),
            signingCredentials: new SigningCredentials(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(ApiFactory.TestJwtSecret)), SecurityAlgorithms.HmacSha256));
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", new JwtSecurityTokenHandler().WriteToken(token));
        return client;
    }

    [Fact]
    public async Task SignedTokenWithUnsupportedRoleIsRejected()
    {
        using var client = Client(Guid.NewGuid().ToString("N"));
        var response = await client.GetAsync("/api/v1/accounting/entries");
        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Theory]
    [InlineData("WAREHOUSE_STAFF")]
    [InlineData("REPAIR_TECHNICIAN")]
    [InlineData("SALE_STAFF")]
    public async Task InventoryRolesCannotAccessAccounting(string role)
    {
        using var client = Client(role);
        (await client.GetAsync("/api/v1/accounting/entries")).StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task SaleStaffCannotConfigureSalary()
    {
        using var client = Client("SALE_STAFF");
        (await client.PostAsJsonAsync("/api/v1/accounting/salaries", new
        {
            userId = 1,
            amount = 100,
            effectiveFrom = "2026-01-01"
        })).StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task AutomaticMaterialIssueStillAcceptsAnEmptyJsonObject()
    {
        // This HTTP binding test does not exercise relational transactions.
        using var host = factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.AddScoped<DbContextOptions<PianoBeautyDbContext>>(_ => new DbContextOptionsBuilder<PianoBeautyDbContext>()
                .UseInMemoryDatabase("MaterialIssueHttpBinding").ConfigureWarnings(w => w.Ignore(InMemoryEventId.TransactionIgnoredWarning)).Options)));
        using var authorized = Client("WAREHOUSE_STAFF");
        using var client = host.CreateClient();
        client.DefaultRequestHeaders.Authorization = authorized.DefaultRequestHeaders.Authorization;
        var response = await client.PostAsJsonAsync("/api/v1/business-inventory/repairs/999999/issue-materials", new
        {
        });
        response.StatusCode.Should().Be(HttpStatusCode.NotFound, await response.Content.ReadAsStringAsync());
    }

    [Theory]
    [InlineData("SALE_STAFF")]
    [InlineData("WAREHOUSE_STAFF")]
    [InlineData("REPAIR_TECHNICIAN")]
    public async Task OnlyOwnerAndAdminCanConfigureInstrumentGroupSellingPrice(string role)
    {
        using var client = Client(role);
        (await client.PutAsJsonAsync("/api/v1/instrument-selling-prices", new
        {
            brandId = 1,
            modelId = 1,
            condition = "Used",
            price = 100
        }))
            .StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Theory]
    [InlineData("WAREHOUSE_STAFF")]
    [InlineData("REPAIR_TECHNICIAN")]
    [InlineData("SALE_STAFF")]
    public async Task InstrumentSellingPrice_OnlyOwnerAndAdminCanChangeIndividualPrices(string role)
    {
        using var client = Client(role);
        (await client.PutAsJsonAsync("/api/v1/instrument-selling-prices/instruments/1", new
        {
            price = 100
        }))
            .StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await client.DeleteAsync("/api/v1/instrument-selling-prices/instruments/1"))
            .StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task TechnicianCannotApproveOwnUnrepairableReport()
    {
        using var client = Client("REPAIR_TECHNICIAN");
        (await client.PostAsJsonAsync("/api/v1/business-inventory/assessments/1/review", new
        {
            approve = true
        })).StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task AnonymousCannotCreateOutboundOrder()
    {
        using var client = factory.CreateClient();
        (await client.PostAsJsonAsync("/api/v1/outbound-orders", new
        {
        }))
            .StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task WarehouseStaffCannotCreateOutboundOrder()
    {
        using var client = Client("WAREHOUSE_STAFF");
        (await client.PostAsJsonAsync("/api/v1/outbound-orders", new
        {
        }))
            .StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task SaleStaffCanReachCreateOutboundOrderValidation()
    {
        using var client = Client("SALE_STAFF");
        var response = await client.PostAsJsonAsync("/api/v1/outbound-orders", new
        {
        });
        response.StatusCode.Should().NotBe(HttpStatusCode.Forbidden);
        response.StatusCode.Should().NotBe(HttpStatusCode.Unauthorized);
    }
}
