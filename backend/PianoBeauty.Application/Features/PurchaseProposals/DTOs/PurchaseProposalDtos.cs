using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.PurchaseProposals.DTOs;

public sealed class PurchaseProposalDto
{
    public long PurchaseProposalId { get; set; }
    public string ProposalCode { get; set; } = null!;
    public string Title { get; set; } = null!;
    public string? Description { get; set; }
    public string Status { get; set; } = null!;
    public long CreatedBy { get; set; }
    public string? CreatedByUsername { get; set; }
    public long? ReviewedBy { get; set; }
    public string? ReviewedByUsername { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public string? RejectionReason { get; set; }
    public long? PurchaseOrderId { get; set; }
    public string? PurchaseOrderCode { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public IReadOnlyList<PurchaseProposalItemDto> Items { get; set; } = [];
    public IReadOnlyList<PurchaseProposalSparePartItemDto> SparePartItems { get; set; } = [];
}

public sealed class PurchaseProposalItemDto
{
    public long PurchaseProposalItemId { get; set; }
    public long InstrumentTypeId { get; set; }
    public string? InstrumentTypeName { get; set; }
    public long ModelId { get; set; }
    public string? ModelName { get; set; }
    public long? BrandId { get; set; }
    public string? BrandName { get; set; }
    public string InstrumentName { get; set; } = null!;
    public string Condition { get; set; } = null!;
    public int RecommendedQuantity { get; set; }
    public decimal PurchasePrice { get; set; }
    public string Note { get; set; } = null!;
}

public sealed class PurchaseProposalSparePartItemDto
{
    public long PurchaseProposalSparePartItemId { get; set; }
    public long SparePartId { get; set; }
    public string PartCode { get; set; } = null!;
    public string PartName { get; set; } = null!;
    public string? Category { get; set; }
    public string Unit { get; set; } = null!;
    public int RecommendedQuantity { get; set; }
    public int? PackageQuantity { get; set; }
    public int? QuantityPerPackage { get; set; }
    public decimal PurchasePrice { get; set; }
    public string Note { get; set; } = null!;
}

public sealed class CreatePurchaseProposalDto
{
    public string Title { get; set; } = null!;
    public string? Description { get; set; }
    public IReadOnlyList<CreatePurchaseProposalItemDto> Items { get; set; } = [];
    public IReadOnlyList<CreatePurchaseProposalSparePartItemDto> SparePartItems { get; set; } = [];
}

public sealed class CreatePurchaseProposalItemDto
{
    public long? InstrumentTypeId { get; set; }
    public string? InstrumentTypeName { get; set; }
    public long? ModelId { get; set; }
    public string? ModelName { get; set; }
    public long? BrandId { get; set; }
    public string? BrandName { get; set; }
    public string? InstrumentName { get; set; }
    public string Condition { get; set; } = null!;
    public int RecommendedQuantity { get; set; }
    public decimal PurchasePrice { get; set; }
    public string? Note { get; set; }
}

/// <summary>
/// DTO để tạo dòng linh kiện trong đề xuất.
/// Linh kiện luôn là New (không có Used).
/// </summary>
public sealed class CreatePurchaseProposalSparePartItemDto
{
    public long? SparePartId { get; set; }
    public string? PartCode { get; set; }
    public string? PartName { get; set; }
    public string? Category { get; set; }
    public string? Unit { get; set; }
    public int RecommendedQuantity { get; set; }
    public int? PackageQuantity { get; set; }
    public int? QuantityPerPackage { get; set; }
    public decimal PurchasePrice { get; set; }
    public string? Note { get; set; }
}

public static class PurchaseProposalMapper
{
    public static PurchaseProposalDto ToDto(PurchaseProposal item) => new()
    {
        PurchaseProposalId = item.PurchaseProposalId,
        ProposalCode = item.ProposalCode,
        Title = item.Title,
        Description = item.Description,
        Status = (item.PurchaseOrders.Count > 0 || item.Status == "PoCreated" || item.Status == "Ordered") ? "PoCreated" : item.Status,
        CreatedBy = item.CreatedBy,
        CreatedByUsername = item.CreatedByUser?.Username,
        ReviewedBy = item.ReviewedBy,
        ReviewedByUsername = item.ReviewedByUser?.Username,
        ReviewedAt = item.ReviewedAt,
        RejectionReason = item.RejectionReason,
        PurchaseOrderId = item.PurchaseOrders.FirstOrDefault()?.BatchId,
        PurchaseOrderCode = item.PurchaseOrders.FirstOrDefault()?.BatchCode,
        CreatedAt = item.CreatedAt,
        UpdatedAt = item.UpdatedAt,
        Items = item.Items
            .OrderBy(proposalItem => proposalItem.PurchaseProposalItemId)
            .Select(proposalItem => new PurchaseProposalItemDto
            {
                PurchaseProposalItemId = proposalItem.PurchaseProposalItemId,
                InstrumentTypeId = proposalItem.InstrumentTypeId,
                InstrumentTypeName = proposalItem.InstrumentType?.TypeName ?? proposalItem.Model?.InstrumentType?.TypeName,
                ModelId = proposalItem.ModelId,
                ModelName = proposalItem.Model?.ModelName,
                BrandId = proposalItem.Model?.BrandId,
                BrandName = proposalItem.Model?.Brand?.BrandName,
                InstrumentName = proposalItem.InstrumentName,
                Condition = proposalItem.Condition,
                RecommendedQuantity = proposalItem.RecommendedQuantity,
                PurchasePrice = proposalItem.PurchasePrice,
                Note = proposalItem.NoteSnapshot
            })
            .ToList(),
        SparePartItems = item.SparePartItems
            .OrderBy(item => item.PurchaseProposalSparePartItemId)
            .Select(item => new PurchaseProposalSparePartItemDto
            {
                PurchaseProposalSparePartItemId = item.PurchaseProposalSparePartItemId,
                SparePartId = item.SparePartId,
                PartCode = item.SparePart?.PartCode ?? string.Empty,
                PartName = item.PartName,
                Category = item.Category,
                Unit = item.Unit,
                RecommendedQuantity = item.RecommendedQuantity,
                PackageQuantity = item.PackageQuantity,
                QuantityPerPackage = item.QuantityPerPackage,
                PurchasePrice = item.PurchasePrice,
                Note = item.NoteSnapshot
            })
            .ToList()
    };
}
