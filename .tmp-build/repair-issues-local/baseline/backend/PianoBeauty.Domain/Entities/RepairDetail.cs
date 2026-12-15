using System;

namespace PianoBeauty.Domain.Entities
{
    public class RepairDetail
    {
        public long RepairDetailId { get; set; }
        public long RepairOrderId { get; set; }
        public string? RepairType { get; set; }
        public string Description { get; set; } = null!;
        public string Status { get; set; } = null!;
        public string? Notes { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }

        public RepairOrder RepairOrder { get; set; } = null!;
    }
}

