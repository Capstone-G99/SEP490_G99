namespace PianoBeauty.Domain.Entities;

public sealed class RepairAssignment
{
    public long RepairAssignmentId { get; set; }
    public DateTime Deadline { get; set; }
    public string? OverdueReason { get; set; }
    public DateTime? OverdueRequestedAt { get; set; }
    public long? OverdueRequestedBy { get; set; }
    public DateTime? UnassignedAt { get; set; }
    public ICollection<RepairAssignmentItem> Items { get; set; } = [];
}

public sealed class RepairAssignmentItem
{
    public long RepairOrderId { get; set; }
    public RepairOrder RepairOrder { get; set; } = null!;
    public long RepairAssignmentId { get; set; }
    public RepairAssignment Assignment { get; set; } = null!;
}
