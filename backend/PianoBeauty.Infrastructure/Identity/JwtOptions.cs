namespace PianoBeauty.Infrastructure.Identity;

public sealed class JwtOptions
{
    public const string SectionName = "Jwt";
    public const string DefaultIssuer = "PianoBeauty";
    public const string DefaultAudience = "PianoBeauty.API";

    public string Secret { get; init; } = string.Empty;
    public string Issuer { get; init; } = DefaultIssuer;
    public string Audience { get; init; } = DefaultAudience;
    public int AccessTokenMinutes { get; init; } = 15;
}
