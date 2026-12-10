namespace PianoBeauty.Application.Common.Models;

public sealed record JwtTokenResult(
    string AccessToken,
    int ExpiresIn,
    string TokenType = "Bearer");
