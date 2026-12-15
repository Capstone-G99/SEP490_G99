namespace PianoBeauty.Domain.Entities;

public class BusinessAuditEntry
{
    public long BusinessAuditEntryId { get; set; }
    public string EntityType { get; set; } = "";
    public long EntityId { get; set; }
    public string Action { get; set; } = "";
    public string BeforeValue { get; set; } = "";
    public string AfterValue { get; set; } = "";
    public long PerformedBy { get; set; }
    public DateTime OccurredAt { get; set; } = DateTime.UtcNow;
}
