using System.IdentityModel.Tokens.Jwt;
using Microsoft.Extensions.Options;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Identity;

namespace PianoBeauty.Infrastructure.IntegrationTests;

public sealed class JwtTokenServiceTests
{
    [Fact]
    public void GenerateToken_UsesDefaultIssuerAndAudience_WhenOnlySecretIsConfigured()
    {
        var options = Options.Create(new JwtOptions
        {
            Secret = "test-jwt-secret-must-be-at-least-32-characters-long"
        });
        var service = new JwtTokenService(options);
        var user = new User
        {
            UserId = 1,
            Username = "admin",
            Email = "admin@pianobeauty.local",
            Role = new Role { RoleCode = "ADMIN", RoleName = "Administrator" }
        };

        var result = service.GenerateToken(user);
        var token = new JwtSecurityTokenHandler().ReadJwtToken(result.AccessToken);

        token.Issuer.Should().Be(JwtOptions.DefaultIssuer);
        token.Audiences.Should().ContainSingle(JwtOptions.DefaultAudience);
    }
}
