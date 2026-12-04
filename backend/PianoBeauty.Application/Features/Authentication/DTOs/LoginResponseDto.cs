namespace PianoBeauty.Application.Features.Authentication.DTOs;

public sealed class LoginResponseDto
{
    public string AccessToken { get; init; } = string.Empty;
    public int ExpiresIn { get; init; }
    public string TokenType { get; init; } = "Bearer";
    public AuthenticatedUserDto User { get; init; } = null!;
}

public sealed class AuthenticatedUserDto
{
    public long Id { get; init; }
    public string Username { get; init; } = string.Empty;
    public string? Email { get; init; }
    public string FullName { get; init; } = string.Empty;
    public string Role { get; init; } = string.Empty;
    public IReadOnlyList<string> Permissions { get; init; } = [];
}
