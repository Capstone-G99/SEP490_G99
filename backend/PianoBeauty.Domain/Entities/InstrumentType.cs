using System;

namespace PianoBeauty.Domain.Entities
{
    public class InstrumentType
    {
        public long InstrumentTypeId { get; set; }
        public string? TypeCode { get; set; }
        public string TypeName { get; set; } = null!;
        public string? Description { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }
}

