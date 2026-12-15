namespace PianoBeauty.Domain.Entities;

public class DispatchOrder
{
    public long DispatchOrderId { get; set; }
    public long OutboundOrderId { get; set; }
    public string Status { get; set; } = "PendingDispatch";
    public string PaymentStatus { get; set; } = "Unpaid";
    public decimal DepositAmount { get; set; }
    public int Revision { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? DispatchedAt { get; set; }
    public DateTime? DeliveredAt { get; set; }
    public DateTime? ReturnedAt { get; set; }
    public long? ReturnReceivingRecordId { get; set; }
    public OutboundOrder OutboundOrder { get; set; } = null!;
    public ReceivingRecord? ReturnReceivingRecord { get; set; }
}
