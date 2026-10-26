namespace PianoBeauty.Application.Features.Instruments.DTOs;

public class InstrumentDto
{
    public long InstrumentId { get; set; }
    public string InventoryNumber { get; set; } = null!;
    public long? BatchId { get; set; }
    public long InstrumentTypeId { get; set; }
    public string? InstrumentTypeName { get; set; }
    public long ModelId { get; set; }
    public string? ModelName { get; set; }
    public string? BrandName { get; set; }
    public string? SerialNumber { get; set; }
    public string? Color { get; set; }
    public string? Size { get; set; }
    public int? Year { get; set; }
    public string Condition { get; set; } = null!;
    public decimal PurchasePrice { get; set; }
    public decimal CurrentCostPrice { get; set; }
    public decimal? SellingPrice { get; set; }
    public string PriceGroupCondition => PianoBeauty.Domain.InstrumentPricing.ConditionKey(Condition);
    public string Status { get; set; } = null!;
    public long? LocationId { get; set; }
    public string? LocationCode { get; set; }
    public string? LocationName { get; set; }
    public string? Notes { get; set; }
    public DateTime? ReceivedDate { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class InstrumentDetailDto : InstrumentDto
{
    public InstrumentTypeSummaryDto? InstrumentType { get; set; }
    public ModelSummaryDto? Model { get; set; }
    public BatchSummaryDto? Batch { get; set; }
    public LocationSummaryDto? Location { get; set; }
}

public class InstrumentTypeSummaryDto
{
    public long InstrumentTypeId { get; set; }
    public string TypeName { get; set; } = null!;
}

public class ModelSummaryDto
{
    public long ModelId { get; set; }
    public string ModelName { get; set; } = null!;
    public BrandSummaryDto? Brand { get; set; }
}

public class BrandSummaryDto
{
    public long BrandId { get; set; }
    public string BrandName { get; set; } = null!;
}

public class BatchSummaryDto
{
    public long BatchId { get; set; }
    public string BatchCode { get; set; } = null!;
}

public class LocationSummaryDto
{
    public long LocationId { get; set; }
    public string LocationCode { get; set; } = null!;
    public string? LocationName { get; set; }
}
