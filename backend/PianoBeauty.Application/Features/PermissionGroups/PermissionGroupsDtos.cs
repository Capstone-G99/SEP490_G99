
namespace PianoBeauty.Application.Features.PermissionGroups;

public sealed class PermissionGroupRequest
{
    public string GroupCode { get; set; } = "";
    public string GroupName { get; set; } = "";
    public string? Description { get; set; }
}
