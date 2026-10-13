namespace PianoBeauty.Domain.Entities
{
    public class WarehouseLocation
    {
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
        /// Dãy (Aisle): áp dụng cho vị trí lưu trữ linh kiện
        /// </summary>
        public string? Aisle { get; set; }
        /// <summary>
        /// Kệ (Rack): áp dụng cho vị trí lưu trữ linh kiện
        /// </summary>
        public string? Rack { get; set; }
        /// <summary>
        /// Số lượng thùng lưu trữ tối đa của kệ (QuantityBox)
        /// </summary>
        public int? QuantityBox { get; set; }
        public bool IsActive { get; set; }
    }
}
