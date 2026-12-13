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
            PasswordHash = "test-password-hash",
            Role = new Role { RoleCode = "ADMIN", RoleName = "Administrator" }
        };

        var result = service.GenerateToken(user);
        var token = new JwtSecurityTokenHandler().ReadJwtToken(result.AccessToken);

        token.Issuer.Should().Be(JwtOptions.DefaultIssuer);
        token.Audiences.Should().ContainSingle(JwtOptions.DefaultAudience);
    }

    [Fact]
    public void SessionStamp_ChangesOnlyWhenPasswordOrSigningKeyChanges_AndDoesNotExposePasswordHash()
    {
        const string passwordHash = "test-stored-bcrypt-hash";
        const string signingKey = "test-jwt-secret-must-be-at-least-32-characters-long";
        var original = SessionSecurityStamp.Create(passwordHash, signingKey);
        SessionSecurityStamp.Create(passwordHash, signingKey).Should().Be(original);
        SessionSecurityStamp.Create("new-stored-bcrypt-hash", signingKey).Should().NotBe(original);
        SessionSecurityStamp.Create(passwordHash, signingKey + "changed").Should().NotBe(original);
        original.Should().NotContain(passwordHash);
        original.Length.Should().Be(64);
    }
}
