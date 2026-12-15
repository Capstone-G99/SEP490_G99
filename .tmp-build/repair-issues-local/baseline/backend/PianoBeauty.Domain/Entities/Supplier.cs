using System;

namespace PianoBeauty.Domain.Entities
{
    public class Supplier
    {
        public long SupplierId { get; set; }
        public string? SupplierCode { get; set; }
        public string SupplierName { get; set; } = null!;
        public string? Phone { get; set; }
        public string? Email { get; set; }
        public string? Address { get; set; }
        public string Status { get; set; } = null!;
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }
}

