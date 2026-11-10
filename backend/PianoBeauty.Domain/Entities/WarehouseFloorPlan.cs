namespace PianoBeauty.Domain.Entities;

public sealed class WarehouseFloorPlan
{
    public int Id { get; set; } = 1;
    public string Revision { get; set; } = string.Empty;
    public string DocumentJson { get; set; } = "{}";
    public DateTime UpdatedAt { get; set; }
}
