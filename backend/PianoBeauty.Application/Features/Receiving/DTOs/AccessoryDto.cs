namespace PianoBeauty.Application.Features.Receiving.DTOs;

public sealed class AccessoryDto
{
    public long AccessoryId { get; set; }
    public string AccessoryCode { get; set; } = null!;
    public string AccessoryName { get; set; } = null!;
    public string? Category { get; set; }
    public string? Brand { get; set; }
    public string Unit { get; set; } = "Cái";
    public int StockQuantity { get; set; }
    public decimal PurchasePrice { get; set; }
    public decimal UnitPrice { get; set; }
    public long? LocationId { get; set; }
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public AccessoryLocationDto? Location { get; set; }
}
