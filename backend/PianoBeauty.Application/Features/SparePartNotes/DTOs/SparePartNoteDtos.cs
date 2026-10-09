using System;
using System.Collections.Generic;

namespace PianoBeauty.Application.Features.SparePartNotes.DTOs;

public sealed class SparePartNoteDto
{
    public long SparePartNoteId { get; set; }
    public string Title { get; set; } = null!;
    public string? Description { get; set; }
    public long WarehouseId { get; set; }
    public string? WarehouseName { get; set; }
    public long? PreferredSupplierId { get; set; }
    public string? PreferredSupplierName { get; set; }
    public string Status { get; set; } = "Draft";
    public long CreatedBy { get; set; }
    public string? CreatedByUsername { get; set; }
    public long? ConvertedToProposalId { get; set; }
    public string? ConvertedToProposalTitle { get; set; }
    public DateTime? ConvertedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public IReadOnlyList<SparePartNoteItemDto> Items { get; set; } = [];
}

public sealed class SparePartNoteItemDto
{
    public long SparePartNoteItemId { get; set; }
    public long SparePartId { get; set; }
    public string PartNameSnapshot { get; set; } = null!;
    public string UnitSnapshot { get; set; } = null!;
    public int RecommendedQuantity { get; set; }
    public decimal EstimatedUnitPrice { get; set; }
    public string? Note { get; set; }
    /// <summary>Truy xuất thêm từ FK (read-only convenience).</summary>
    public string? CurrentPartName { get; set; }
    public string? CurrentUnit { get; set; }
    public int? CurrentStockQuantity { get; set; }
    public int? CurrentMinStockThreshold { get; set; }
}

public sealed class CreateSparePartNoteDto
{
    public string Title { get; set; } = null!;
    public string? Description { get; set; }
    public long WarehouseId { get; set; }
    public long? PreferredSupplierId { get; set; }
    public IReadOnlyList<CreateSparePartNoteItemDto> Items { get; set; } = [];
}

public sealed class CreateSparePartNoteItemDto
{
    public long SparePartId { get; set; }
    public int RecommendedQuantity { get; set; }
    public decimal EstimatedUnitPrice { get; set; }
    public string? Note { get; set; }
}

public sealed class UpdateSparePartNoteDto
{
    public string Title { get; set; } = null!;
    public string? Description { get; set; }
    public long WarehouseId { get; set; }
    public long? PreferredSupplierId { get; set; }
    /// <summary>Chỉ áp dụng khi Status=Draft; với Converted chỉ cho phép đổi Title/Description.</summary>
    public IReadOnlyList<CreateSparePartNoteItemDto> Items { get; set; } = [];
}