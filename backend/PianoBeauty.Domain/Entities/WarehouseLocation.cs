namespace PianoBeauty.Domain.Entities
{
    public class WarehouseLocation
    {
        public const string RepairWorkspaceType = "REPAIR_WORKSPACE";
        public const string PickingWorkspaceType = "PICKING_WORKSPACE";

        public long LocationId { get; set; }
        public string LocationCode { get; set; } = null!;
        public string? LocationName { get; set; }
        public string? Description { get; set; }
        /// <summary>
        /// Loại vị trí lưu kho: "INSTRUMENT" (Nhạc cụ) hoặc "SPARE_PART" (Linh kiện)
        /// </summary>
        public string LocationType { get; set; } = "INSTRUMENT";
        /// <summary>
        /// Khu vực (Zone): áp dụng cho cả nhạc cụ và linh kiện
        /// </summary>
        public string? Zone { get; set; }
        /// <summary>
        /// Hàng/Dãy (Aisle): hàng đối với nhạc cụ, dãy đối với linh kiện
        /// </summary>
        public string? Aisle { get; set; }
        /// <summary>
        /// Ô/Kệ (Rack): ô đối với nhạc cụ, kệ đối với linh kiện
        /// </summary>
        public string? Rack { get; set; }
        /// <summary>
        /// Số lượng thùng lưu trữ tối đa của kệ (QuantityBox)
        /// </summary>
        public int? QuantityBox { get; set; }
        public bool IsActive { get; set; }
    }
}
