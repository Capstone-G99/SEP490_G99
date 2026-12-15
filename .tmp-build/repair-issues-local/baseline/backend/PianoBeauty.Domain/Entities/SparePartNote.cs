using System;
using System.Collections.Generic;

namespace PianoBeauty.Domain.Entities;

/// <summary>
/// Ghi chú linh kiện do Manager tạo để theo dõi nhu cầu bổ sung tồn kho.
/// </summary>
public class SparePartNote
{
    public long SparePartNoteId { get; set; }
    public string Title { get; set; } = null!;
    public string? Description { get; set; }
    public long? PreferredSupplierId { get; set; }
    /// <summary>Trạng thái: Draft / Converted / Archived.</summary>
    public string Status { get; set; } = "Draft";
    public long CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public User Creator { get; set; } = null!;
    public Supplier? PreferredSupplier { get; set; }
    public ICollection<SparePartNoteItem> Items { get; set; } = new List<SparePartNoteItem>();
}
