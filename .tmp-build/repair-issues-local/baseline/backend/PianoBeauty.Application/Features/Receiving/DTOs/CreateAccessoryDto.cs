using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving.DTOs;

public class CreateAccessoryDto
{
    public string? AccessoryCode { get; set; }
    public string AccessoryName { get; set; } = null!;
    public string? Category { get; set; }
    public string? Brand { get; set; }
    public string? Unit { get; set; }
    public int StockQuantity { get; set; } = 1;
    public decimal PurchasePrice { get; set; }
    public decimal UnitPrice { get; set; }
    public long? LocationId { get; set; }
    public string? Notes { get; set; }

    public Accessory ToEntity()
    {
        var code = string.IsNullOrWhiteSpace(AccessoryCode)
            ? $"ACC-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpper()}"
            : AccessoryCode.Trim();

        return new Accessory
        {
            AccessoryCode = code,
            AccessoryName = AccessoryName.Trim(),
            Category = Category?.Trim() ?? "Phụ kiện khác",
            Brand = string.IsNullOrWhiteSpace(Brand) ? null : Brand.Trim(),
            Unit = string.IsNullOrWhiteSpace(Unit) ? "Cái" : Unit.Trim(),
            StockQuantity = StockQuantity > 0 ? StockQuantity : 1,
            PurchasePrice = PurchasePrice >= 0 ? PurchasePrice : 0,
            UnitPrice = UnitPrice >= 0 ? UnitPrice : PurchasePrice,
            LocationId = LocationId,
            Notes = Notes,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

    }

}
