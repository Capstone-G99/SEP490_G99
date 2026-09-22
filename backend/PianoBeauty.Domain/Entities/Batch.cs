using System;
using System.Collections.Generic;

namespace PianoBeauty.Domain.Entities
{
    public class Batch
    {
        public long BatchId { get; set; }
        public string BatchCode { get; set; } = null!;
        public string? Source { get; set; }
        public long? SupplierId { get; set; }
        public DateTime? ReceivedDate { get; set; }
        public string? Notes { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }

        public Supplier? Supplier { get; set; }
        public ICollection<Instrument> Instruments { get; set; } = new List<Instrument>();
    }
}

