using Microsoft.AspNetCore.Authorization;
using PianoBeauty.Application.Common.Security;

namespace PianoBeauty.API.Authorization;

[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method, AllowMultiple = true)]
public sealed class PermissionAuthorizeAttribute : AuthorizeAttribute
{
    public PermissionAuthorizeAttribute(string permissionCode)
    {
        Policy = $"{PermissionCodes.PolicyPrefix}{permissionCode}";
    }
}
