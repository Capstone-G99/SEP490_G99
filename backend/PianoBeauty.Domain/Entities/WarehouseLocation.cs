namespace PianoBeauty.Domain.Entities
{
    public class WarehouseLocation
    {
        public long LocationId { get; set; }
        public long WarehouseId { get; set; }
        public string LocationCode { get; set; } = null!;
        public string? LocationName { get; set; }
        public string? Description { get; set; }
        public bool IsActive { get; set; }

        public Warehouse Warehouse { get; set; } = null!;
    }
}

