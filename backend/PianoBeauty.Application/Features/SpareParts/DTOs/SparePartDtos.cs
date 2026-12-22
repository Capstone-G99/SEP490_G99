using System;
using System.Collections.Generic;

namespace PianoBeauty.Application.Features.SpareParts.DTOs;

public sealed class SparePartPriceBranchDto
{
    public decimal UnitCost { get; set; }
    public int TotalBoxes { get; set; }
    public int TotalQuantity { get; set; }
}

public sealed class SparePartDto
{
    public long SparePartId { get; set; }
    public string PartCode { get; set; } = null!;
    public string PartName { get; set; } = null!;
    public string? Description { get; set; }
    public string? Category { get; set; }
    public string Unit { get; set; } = null!;
    public int StockQuantity { get; set; }
    public decimal? AvailableForRepair { get; set; }
    public int MinStockThreshold { get; set; }
    public decimal UnitPrice { get; set; }
    public long? LocationId { get; set; }
    public string? LocationCode { get; set; }
    public string? LocationName { get; set; }
    public int TotalBoxes { get; set; }
    public bool IsBelowThreshold => StockQuantity < MinStockThreshold;
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public List<SparePartPriceBranchDto> PriceBranches { get; set; } = new();
}

public sealed class CreateSparePartDto
{
    public string PartCode { get; set; } = null!;
    public string PartName { get; set; } = null!;
    public string? Description { get; set; }
    public string? Category { get; set; }
    public string Unit { get; set; } = null!;
    public int StockQuantity { get; set; } = 0;
    public int MinStockThreshold { get; set; } = 0;
    public decimal UnitPrice { get; set; }
    public long? LocationId { get; set; }
}

public sealed class UpdateSparePartDto
{
    public string? PartCode { get; set; }
    public string? PartName { get; set; }
    public string? Description { get; set; }
    public string? Category { get; set; }
    public string? Unit { get; set; }
    public int? MinStockThreshold { get; set; }
    public decimal? UnitPrice { get; set; }
    public long? LocationId { get; set; }
}

public sealed class SparePartCategoryDto
{
    public string Category { get; set; } = null!;
    public int Count { get; set; }
}
