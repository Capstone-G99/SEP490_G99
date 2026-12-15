namespace PianoBeauty.Domain.Entities;

public sealed class SparePartPurchaseReceipt
{
    public long Id { get; set; }
    public string RequestId { get; set; } = "";
    public string RequestHash { get; set; } = "";
    public string ReceiptCode { get; set; } = "";
    public string SourceName { get; set; } = "";
    public string? OrderReference { get; set; }
    public DateTime ReceivedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public long CreatedBy { get; set; }
    public decimal ShippingCost { get; set; }
    public decimal GoodsTotal { get; set; }
    public decimal TotalCost { get; set; }
    public string DetailsJson { get; set; } = "";
}
