using System;

namespace PianoBeauty.Domain.Entities
{
    public class Accessory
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

        public WarehouseLocation? Location { get; set; }
    }
}

