using System.Linq;
using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using PianoBeauty.Application.Common.Interfaces;

namespace PianoBeauty.API.Services;

/// <summary>
/// HTTP-aware implementation of <see cref="ICurrentUserService"/> backed by the
/// authenticated principal's <c>sub</c> / <c>nameidentifier</c> claim.
/// </summary>
public sealed class CurrentUserService : ICurrentUserService
{
    private readonly IHttpContextAccessor _httpContextAccessor;

    public CurrentUserService(IHttpContextAccessor httpContextAccessor)
    {
        _httpContextAccessor = httpContextAccessor;
    }

    public long? UserId
    {
        get
        {
            var user = _httpContextAccessor.HttpContext?.User;
            if (user?.Identity?.IsAuthenticated != true)
            {
                return null;
            }

            var raw = user.FindFirstValue(ClaimTypes.NameIdentifier)
                  ?? user.FindFirstValue("sub")
                  ?? user.FindFirstValue("userId");

            return long.TryParse(raw, out var id) ? id : null;
        }
    }

    public bool IsAuthenticated => UserId.HasValue;
}
