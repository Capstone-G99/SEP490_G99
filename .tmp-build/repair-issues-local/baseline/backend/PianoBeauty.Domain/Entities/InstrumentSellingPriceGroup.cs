namespace PianoBeauty.Domain.Entities;

public class InstrumentSellingPriceGroup
{
    public long InstrumentSellingPriceGroupId { get; set; }
    public long ModelId { get; set; }
    public string Condition { get; set; } = null!;
    public decimal SellingPrice { get; set; }
    public int Revision { get; set; }
    public DateTime UpdatedAt { get; set; }
    public long ConfiguredBy { get; set; }
    public InstrumentModel Model { get; set; } = null!;
}
