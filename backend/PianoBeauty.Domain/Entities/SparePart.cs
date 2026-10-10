using System;
using System.Collections.Generic;

namespace PianoBeauty.Domain.Entities
{
    public class SparePart
    {
        public long SparePartId { get; set; }
        public string PartCode { get; set; } = null!;
        public string PartName { get; set; } = null!;
        public string? Description { get; set; }
        public string? Category { get; set; } // e.g. Dây đàn, Phím, Búa
        public string Unit { get; set; } = null!; // e.g. Cái, Sợi, Bộ
        public int StockQuantity { get; set; }
        public int MinStockThreshold { get; set; }
        public decimal UnitPrice { get; set; }
        public long? LocationId { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }

        public WarehouseLocation? Location { get; set; }
        public ICollection<RepairPart> RepairParts { get; set; } = new List<RepairPart>();
        public ICollection<PurchaseProposalSparePartItem> PurchaseProposalItems { get; set; } = new List<PurchaseProposalSparePartItem>();
    }
}

