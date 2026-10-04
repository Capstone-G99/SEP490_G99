using System;
using System.Collections.Generic;

namespace PianoBeauty.Domain.Entities
{
    public class Inspection
    {
        public long InspectionId { get; set; }
        public long InstrumentId { get; set; }
        public long InspectorId { get; set; }
        public string InspectionType { get; set; } = null!;
        public string Result { get; set; } = null!;
        public DateTime InspectionDate { get; set; }
        public string? Notes { get; set; }
        public DateTime CreatedAt { get; set; }

        public Instrument Instrument { get; set; } = null!;
        public User Inspector { get; set; } = null!;
        public ICollection<InspectionItem> Items { get; set; } = new List<InspectionItem>();
    }
}

