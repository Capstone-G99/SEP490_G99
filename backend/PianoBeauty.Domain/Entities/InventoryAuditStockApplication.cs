namespace PianoBeauty.Domain.Entities;

public sealed class InventoryAuditStockApplication
{
    public string ReportId { get; set; } = "";
    public string TaskId { get; set; } = "";
    public long AppliedBy { get; set; }
    public DateTime AppliedAt { get; set; }
    public string ChangesJson { get; set; } = "[]";
}
