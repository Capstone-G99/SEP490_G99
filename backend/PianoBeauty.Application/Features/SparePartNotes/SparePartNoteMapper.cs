using PianoBeauty.Application.Features.SparePartNotes.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.SparePartNotes;

/// <summary>
/// Maps <see cref="SparePartNote"/> entity → DTO. Đặt ở Application layer (PianoBeauty-independent)
/// để tái sử dụng giữa Commands/Queries; truy xuất FK thêm (CurrentPartName, StockQuantity, ...).
/// </summary>
public static class SparePartNoteMapper
{
    public static SparePartNoteDto ToDto(SparePartNote note) => new()
    {
        SparePartNoteId = note.SparePartNoteId,
        Title = note.Title,
        Description = note.Description,
        WarehouseId = note.WarehouseId,
        WarehouseName = note.Warehouse?.WarehouseName,
        PreferredSupplierId = note.PreferredSupplierId,
        PreferredSupplierName = note.PreferredSupplier?.SupplierName,
        Status = note.Status,
        CreatedBy = note.CreatedBy,
        CreatedByUsername = note.Creator?.Username,
        ConvertedToProposalId = note.ConvertedToProposalId,
        ConvertedToProposalTitle = note.ConvertedToProposal?.Title,
        ConvertedAt = note.ConvertedAt,
        CreatedAt = note.CreatedAt,
        UpdatedAt = note.UpdatedAt,
        Items = note.Items
            .OrderBy(i => i.SparePartNoteItemId)
            .Select(i => new SparePartNoteItemDto
            {
                SparePartNoteItemId = i.SparePartNoteItemId,
                SparePartId = i.SparePartId,
                PartNameSnapshot = i.PartNameSnapshot,
                UnitSnapshot = i.UnitSnapshot,
                RecommendedQuantity = i.RecommendedQuantity,
                EstimatedUnitPrice = i.EstimatedUnitPrice,
                Note = i.Note,
                CurrentPartName = i.SparePart?.PartName,
                CurrentUnit = i.SparePart?.Unit,
                CurrentStockQuantity = i.SparePart?.StockQuantity,
                CurrentMinStockThreshold = i.SparePart?.MinStockThreshold
            })
            .ToList()
    };
}