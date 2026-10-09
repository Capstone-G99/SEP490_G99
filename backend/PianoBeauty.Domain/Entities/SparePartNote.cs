using System;
using System.Collections.Generic;

namespace PianoBeauty.Domain.Entities;

/// <summary>
/// Note đề xuất mua linh kiện do Manager tạo. Tập hợp các Linh kiện dưới ngưỡng
/// (hoặc chọn thủ công) để chuẩn bị cho một Purchase Proposal.
/// </summary>
public class SparePartNote
{
    public long SparePartNoteId { get; set; }
    public string Title { get; set; } = null!;
    public string? Description { get; set; }
    public long WarehouseId { get; set; }
    public long? PreferredSupplierId { get; set; }
    /// <summary>Trạng thái: Draft / Converted / Archived.</summary>
    public string Status { get; set; } = "Draft";
    public long CreatedBy { get; set; }
    public long? ConvertedToProposalId { get; set; }
    public DateTime? ConvertedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public Warehouse Warehouse { get; set; } = null!;
    public User Creator { get; set; } = null!;
    public Supplier? PreferredSupplier { get; set; }
    public PurchaseProposal? ConvertedToProposal { get; set; }
    public ICollection<SparePartNoteItem> Items { get; set; } = new List<SparePartNoteItem>();
}