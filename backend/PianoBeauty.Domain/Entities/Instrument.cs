using System;

namespace PianoBeauty.Domain.Entities
{
    public class Instrument
    {
        public long InstrumentId { get; set; }
        public string InventoryNumber { get; set; } = null!;
        public long? BatchId { get; set; }
        public long InstrumentTypeId { get; set; }
        public long ModelId { get; set; }
        public string? SerialNumber { get; set; }
        public string? Color { get; set; }
        public string? Size { get; set; }
        public int? Year { get; set; }
        public string? Origin { get; set; }
        public string Condition { get; set; } = null!;
        public decimal PurchasePrice { get; set; }
        public decimal CurrentCostPrice { get; set; }
        public string Status { get; set; } = null!;
        public long? WarehouseId { get; set; }
        public long? LocationId { get; set; }
        public string? Notes { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }

        public Batch? Batch { get; set; }
        public InstrumentType InstrumentType { get; set; } = null!;
        public InstrumentModel Model { get; set; } = null!;
        public Warehouse? Warehouse { get; set; }
        public WarehouseLocation? Location { get; set; }
    }
}

