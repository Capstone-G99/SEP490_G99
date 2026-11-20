namespace PianoBeauty.Domain.Entities;

public class OutboundOrder
{
    public long OutboundOrderId { get; set; }
    public string OrderCode { get; set; } = null!;
    public DateTime OutboundDate { get; set; }
    public string Status { get; set; } = "Completed";
    public string SalesChannel { get; set; } = "Unclassified";
    public bool IsLiquidation { get; set; }
    public DateTime? DeliveredAt { get; set; }
    public bool IsBusinessCompleted { get; set; }
    public int Revision { get; set; }
    /// <summary>
    /// Internal workflow metadata used by delivery, payment and return flows.
    /// This value is not exposed as an outbound-order remark through the API.
    /// </summary>
    public string? WorkflowData { get; set; }
    public long CreatedBy { get; set; }
    public long? AssignedTo { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public User Creator { get; set; } = null!;
    public User? AssignedStaff { get; set; }
    public DispatchOrder? DispatchOrder { get; set; }
    public OutboundOrderPaymentDetails? PaymentDetails { get; set; }
    public ICollection<OutboundOrderItem> Items { get; set; } = new List<OutboundOrderItem>();
}

public class OutboundOrderItem
{
    public long OutboundOrderItemId { get; set; }
    public long OutboundOrderId { get; set; }
    public long InstrumentId { get; set; }
    public long FromLocationId { get; set; }
    public long? InventoryTransactionId { get; set; }
    public long? RepairOrderId { get; set; }
    public string? Status { get; set; }
    public decimal? SalePrice { get; set; }
    public decimal? CostPrice { get; set; }
    public bool WasIssued { get; set; }
    public string? IssuedCondition { get; set; }
    public string? Notes { get; set; }
    public long? ReplacedByItemId { get; set; }
    public OutboundOrder OutboundOrder { get; set; } = null!;
    public Instrument Instrument { get; set; } = null!;
    public InventoryTransaction? InventoryTransaction { get; set; }
    public OutboundOrderItem? ReplacedByItem { get; set; }
    public RepairOrder? RepairOrder { get; set; }
}
