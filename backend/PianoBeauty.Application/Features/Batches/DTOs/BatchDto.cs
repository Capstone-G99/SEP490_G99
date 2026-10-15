namespace PianoBeauty.Application.Features.Batches.DTOs;

public class BatchDto
{
    public long BatchId { get; set; }
    public string BatchCode { get; set; } = null!;
    public string? Source { get; set; }
    public long? SupplierId { get; set; }
    public DateTime? ReceivedDate { get; set; }
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    
    public DateTime? OrderDate { get; set; }
    public string? PaymentMethod { get; set; }
    public DateTime? ExpectedShipDate { get; set; }
    public int TotalQuantity { get; set; }
    public int InstrumentCount { get; set; }
    public int SparePartCount { get; set; }
    public string Status { get; set; } = null!;
    public long? PurchaseProposalId { get; set; }
    public string? PurchaseProposalCode { get; set; }
    public string? PurchaseProposalTitle { get; set; }
    public long? ParentBatchId { get; set; }
    public string? ParentBatchCode { get; set; }
}

public class BatchDetailDto : BatchDto
{
    public SupplierDto? Supplier { get; set; }
    public List<InstrumentSummaryDto> Instruments { get; set; } = new();
    public List<BatchItemDto> BatchItems { get; set; } = new();
}

public class SupplierDto
{
    public long SupplierId { get; set; }
    public string SupplierName { get; set; } = null!;
}

public class InstrumentSummaryDto
{
    public long InstrumentId { get; set; }
    public string InventoryNumber { get; set; } = null!;
    public string Status { get; set; } = null!;
}

public class BatchItemDto
{
    public long BatchItemId { get; set; }
    public long BatchId { get; set; }
    public string Condition { get; set; } = null!;
    public long InstrumentTypeId { get; set; }
    public string? InstrumentTypeName { get; set; }
    public long? BrandId { get; set; }
    public string? BrandName { get; set; }
    public long ModelId { get; set; }
    public string? ModelName { get; set; }
    public string? InstrumentName { get; set; }
    public string? SerialNumber { get; set; }
    public int Quantity { get; set; }
    public int? Year { get; set; }
    public string? Origin { get; set; }
    public decimal ProposedPurchasePrice { get; set; }
    public bool IsSparePart { get; set; }
    public long? SparePartId { get; set; }
    public string? PartCode { get; set; }
    public string? PartName { get; set; }
    public string? PartCategory { get; set; }
    public string? PartUnit { get; set; }
    public int? PackageQuantity { get; set; }
    public int? QuantityPerPackage { get; set; }
}
