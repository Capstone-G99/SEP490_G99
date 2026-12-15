namespace PianoBeauty.Domain.Entities;

public sealed class InstrumentSellingPriceOverride
{
    public long InstrumentId { get; set; }
    public decimal SellingPrice { get; set; }
    public int Revision { get; set; }
    public DateTime UpdatedAt { get; set; }
    public long ConfiguredBy { get; set; }
    public Instrument Instrument { get; set; } = null!;
}
