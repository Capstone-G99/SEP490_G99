namespace PianoBeauty.Domain.Entities;

public class PermissionGroup
{
    public long PermissionGroupId { get; set; }
    public string GroupCode { get; set; } = null!;
    public string GroupName { get; set; } = null!;
    public string? Description { get; set; }
    public ICollection<Permission> Permissions { get; set; } = new List<Permission>();
}
