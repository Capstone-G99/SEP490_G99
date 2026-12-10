namespace PianoBeauty.Application.Features.Receiving.DTOs;

public class UpdateAccessoryDto
{
    public string? AccessoryCode { get; set; }
    public string? AccessoryName { get; set; }
    public string? Category { get; set; }
    public string? Brand { get; set; }
    public string? Unit { get; set; }
    public int? StockQuantity { get; set; }
    public decimal? PurchasePrice { get; set; }
    public decimal? UnitPrice { get; set; }
    public long? LocationId { get; set; }
    public string? Notes { get; set; }
}
