namespace PianoBeauty.Domain.Entities;

/// <summary>
/// Dòng linh kiện trong đề xuất mua hàng.
/// Tách riêng khỏi PurchaseProposalItem (đàn piano) vì linh kiện không cần InstrumentType/Model/Serial.
/// </summary>
public class PurchaseProposalSparePartItem
{
    public long PurchaseProposalSparePartItemId { get; set; }
    public long PurchaseProposalId { get; set; }

    public long SparePartId { get; set; }
    public string PartName { get; set; } = null!;
    public string? Category { get; set; }
    public string Unit { get; set; } = null!;

    /// <summary>
    /// Số lượng đề xuất nhập (linh kiện luôn là New).
    /// </summary>
    public int RecommendedQuantity { get; set; }

    /// <summary>
    /// Số thùng mua.
    /// </summary>
    public int? PackageQuantity { get; set; }

    /// <summary>
    /// Số lượng linh kiện trong mỗi thùng.
    /// </summary>
    public int? QuantityPerPackage { get; set; }

    /// <summary>
    /// Giá nhập tại thời điểm đề xuất.
    /// </summary>
    public decimal PurchasePrice { get; set; }

    /// <summary>
    /// Ghi chú.
    /// </summary>
    public string NoteSnapshot { get; set; } = null!;

    public PurchaseProposal PurchaseProposal { get; set; } = null!;
    public SparePart? SparePart { get; set; }
}
