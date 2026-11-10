namespace PianoBeauty.Domain.Entities;

public sealed class InventoryAuditTask
{
    public string TaskId { get; set; } = "";
    public string Title { get; set; } = "";
    public long StaffId { get; set; }
    public long CreatedById { get; set; }
    public string Status { get; set; } = "pending";
    public DateTime Deadline { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public string TaskJson { get; set; } = "{}";
    public string ReportsJson { get; set; } = "[]";
}
