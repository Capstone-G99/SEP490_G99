namespace PianoBeauty.Application.Features.Receiving.DTOs;

public class UpdateInvoiceDto
{
    public string? Status { get; set; }
    public decimal? FinalTotalAmount { get; set; }
    public string? ShortageResolution { get; set; }
    public decimal? ShortageDeductedAmount { get; set; }
    public decimal? ExchangeRate { get; set; }
    public long? ReceivingRecordId { get; set; }
    public string? ReceivingCode { get; set; }
    public string? CompensationStatus { get; set; }
    public string? CompensationNote { get; set; }
    public string? ReceivingRecordJson { get; set; }
    public string? PaymentNoteJson { get; set; }
    public string? ContractStatus { get; set; }
}
