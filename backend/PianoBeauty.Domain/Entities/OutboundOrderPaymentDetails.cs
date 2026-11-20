namespace PianoBeauty.Domain.Entities;

public class OutboundOrderPaymentDetails
{
    public long OutboundOrderId { get; set; }
    public string? CustomerBankAccountNumber { get; set; }
    public string? CustomerBankName { get; set; }
    public string PaymentMethod { get; set; } = null!;
    public decimal TaxRate { get; set; }
    public decimal? DiscountRate { get; set; }
    public OutboundOrder OutboundOrder { get; set; } = null!;
}
