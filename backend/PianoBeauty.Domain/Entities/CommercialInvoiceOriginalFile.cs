namespace PianoBeauty.Domain.Entities;

public sealed class CommercialInvoiceOriginalFile
{
    public long InvoiceId { get; set; }
    public string StoragePath { get; set; } = null!;
    public string FileName { get; set; } = null!;
    public DateTime UpdatedAt { get; set; }
    public CommercialInvoice Invoice { get; set; } = null!;
}
