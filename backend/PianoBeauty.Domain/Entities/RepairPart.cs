using System;

namespace PianoBeauty.Domain.Entities
{
    public class RepairPart
    {
        public long RepairPartId { get; set; }
        public long RepairDetailId { get; set; }
        public string PartName { get; set; } = null!;
        public decimal Quantity { get; set; }
        public decimal UnitCost { get; set; }
        public decimal TotalCost { get; set; }
        public string? Notes { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }

        public long? SparePartId { get; set; }
        public SparePart? SparePart { get; set; }

        public RepairDetail RepairDetail { get; set; } = null!;
    }
}

