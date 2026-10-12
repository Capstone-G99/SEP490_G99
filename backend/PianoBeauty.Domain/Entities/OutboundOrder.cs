namespace PianoBeauty.Domain.Entities;

public class OutboundOrder
{
    public long OutboundOrderId { get; set; }
    public string OrderCode { get; set; } = null!;
    public DateTime OutboundDate { get; set; }
    public string Status { get; set; } = "Completed";
    public string? Remarks { get; set; }
    public long CreatedBy { get; set; }
    public long? AssignedTo { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public User Creator { get; set; } = null!;
    public User? AssignedStaff { get; set; }
    public ICollection<OutboundOrderItem> Items { get; set; } = new List<OutboundOrderItem>();
}

public class OutboundOrderItem
{
    public long OutboundOrderItemId { get; set; }
    public long OutboundOrderId { get; set; }
    public long InstrumentId { get; set; }
    public long FromWarehouseId { get; set; }
    public long FromLocationId { get; set; }
    public long? InventoryTransactionId { get; set; }
    public string? Status { get; set; }
    public string? Notes { get; set; }
    public long? ReplacedByItemId { get; set; }
    public OutboundOrder OutboundOrder { get; set; } = null!;
    public Instrument Instrument { get; set; } = null!;
    public InventoryTransaction? InventoryTransaction { get; set; }
    public OutboundOrderItem? ReplacedByItem { get; set; }
}
