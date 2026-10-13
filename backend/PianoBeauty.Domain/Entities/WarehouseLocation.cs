namespace PianoBeauty.Domain.Entities
{
    public class WarehouseLocation
    {
        public long LocationId { get; set; }
        public long WarehouseId { get; set; }
        public string LocationCode { get; set; } = null!;
        public string StorageType { get; set; } = "Instrument";
        public string ZoneCode { get; set; } = null!;
        public string AisleCode { get; set; } = null!;
        public string? RackCode { get; set; }
        public string? BinCode { get; set; }
        public string? LocationName { get; set; }
        public string? Description { get; set; }
        public bool IsActive { get; set; }

        public Warehouse Warehouse { get; set; } = null!;
    }
}

