namespace PianoBeauty.Domain.Entities;

/// <summary>
/// Durable server-side state for workflows whose public payload is intentionally
/// schema-flexible. The database row, not a local file, is the source of truth.
/// </summary>
public sealed class OperationalState
{
    public string StateKey { get; set; } = "";
    public string PayloadJson { get; set; } = "{}";
    public long Revision { get; set; }
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
