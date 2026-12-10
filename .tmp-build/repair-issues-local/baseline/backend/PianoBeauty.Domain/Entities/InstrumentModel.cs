using System;

namespace PianoBeauty.Domain.Entities
{
    public class InstrumentModel
    {
        public long ModelId { get; set; }
        public long BrandId { get; set; }
        public long InstrumentTypeId { get; set; }
        public string ModelName { get; set; } = null!;
        public string? Description { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }

        public Brand Brand { get; set; } = null!;
        public InstrumentType InstrumentType { get; set; } = null!;
    }
}

