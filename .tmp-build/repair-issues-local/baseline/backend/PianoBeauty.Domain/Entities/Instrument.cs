using System;

namespace PianoBeauty.Domain.Entities
{
    public class Instrument
    {
        public long InstrumentId { get; set; }
        public string InventoryNumber { get; set; } = null!;
        public long InstrumentTypeId { get; set; }
        public long ModelId { get; set; }
        public string? SerialNumber { get; set; }
        public int? Year { get; set; }
        public string? Origin { get; set; }
        public string Condition { get; set; } = null!;
        public DateOnly? WarrantyExpirationDate { get; set; }
        public decimal PurchasePrice { get; set; }
        public decimal CurrentCostPrice { get; set; }
        [System.ComponentModel.DataAnnotations.Schema.NotMapped]
        public decimal? SellingPrice { get; set; }
        [System.ComponentModel.DataAnnotations.Schema.NotMapped]
        public decimal? GroupSellingPrice { get; set; }
        [System.ComponentModel.DataAnnotations.Schema.NotMapped]
        public decimal? SellingPriceOverride { get; set; }
        public decimal CostBasisAdjustment { get; set; }
        public long? InstrumentPriceVersionId { get; set; }
        public InstrumentPriceVersion? PriceVersion { get; set; }
        public bool IsSurplus { get; set; }
        public bool IsUnrepairableReported { get; set; }
        [System.ComponentModel.DataAnnotations.Schema.NotMapped]
        public long? UnrepairableReportedBy { get; set; }
        public DateTime? ReceivedAt { get; set; }
        public string Status { get; set; } = null!;
        public long? LocationId { get; set; }
        public string? Notes { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }

        public InstrumentType InstrumentType { get; set; } = null!;
        public InstrumentModel Model { get; set; } = null!;
        public WarehouseLocation? Location { get; set; }
    }
}

