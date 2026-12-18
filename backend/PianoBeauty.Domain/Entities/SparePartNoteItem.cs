using System;

namespace PianoBeauty.Domain.Entities;

/// <summary>
/// Dòng linh kiện trong một Note đề xuất. Snapshot tên/đơn vị để giữ lịch sử
/// khi Linh kiện gốc bị sửa/xóa sau này.
/// </summary>
public class SparePartNoteItem
{
    public long SparePartNoteItemId { get; set; }
    public long SparePartNoteId { get; set; }
    public long SparePartId { get; set; }
    /// <summary>Snapshot tên linh kiện tại thời điểm thêm vào Note.</summary>
    public string PartNameSnapshot { get; set; } = null!;
    /// <summary>Snapshot đơn vị tính tại thời điểm thêm vào Note.</summary>
    public string UnitSnapshot { get; set; } = null!;
    public int RecommendedQuantity { get; set; }
    public decimal EstimatedUnitPrice { get; set; }
    public string? Note { get; set; }

    public SparePartNote SparePartNote { get; set; } = null!;
    public SparePart SparePart { get; set; } = null!;
}
