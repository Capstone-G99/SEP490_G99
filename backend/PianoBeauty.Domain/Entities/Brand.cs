using System;

namespace PianoBeauty.Domain.Entities
{
    public class Brand
    {
        public long BrandId { get; set; }
        public string? BrandCode { get; set; }
        public string BrandName { get; set; } = null!;
        public string? Description { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }
}

