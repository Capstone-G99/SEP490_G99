namespace PianoBeauty.Application.Features.Batches.DTOs;

public class CreateBatchDto
{
    public string? BatchCode { get; set; }
    public string? Source { get; set; }
    public long? SupplierId { get; set; }
    public DateTime? ReceivedDate { get; set; }
    public string? Notes { get; set; }
    
    public DateTime? OrderDate { get; set; }
    public string? PaymentMethod { get; set; }
    public DateTime? ExpectedShipDate { get; set; }
    public int TotalQuantity { get; set; }
    public string Status { get; set; } = "PendingSend";
    public long? PurchaseProposalId { get; set; }
    public long? ParentBatchId { get; set; }

    public List<CreateBatchItemDto> BatchItems { get; set; } = new();
}

public class CreateBatchItemDto
{
    public string Condition { get; set; } = "New";
    public long InstrumentTypeId { get; set; }
    public string? InstrumentTypeName { get; set; }
    public long ModelId { get; set; }
    public string? ModelName { get; set; }
    public long? BrandId { get; set; }
    public string? BrandName { get; set; }
    public string? InstrumentName { get; set; }
    public string? SerialNumber { get; set; }
    public int Quantity { get; set; }
    public int? Year { get; set; }
    public string? Origin { get; set; }
    public decimal ProposedPurchasePrice { get; set; }
    public bool IsSparePart { get; set; }
    public long? SparePartId { get; set; }
    public string? PartCode { get; set; }
    public string? Category { get; set; }
    public string? Unit { get; set; }
    public int? PackageQuantity { get; set; }
    public int? QuantityPerPackage { get; set; }
}

public class UpdateBatchDto
{
    public string? Source { get; set; }
    public long? SupplierId { get; set; }
    public DateTime? ReceivedDate { get; set; }
    public string? Notes { get; set; }
    public string? Status { get; set; }
}

public class UpdateBatchStatusDto
{
    public string Status { get; set; } = null!;
}
