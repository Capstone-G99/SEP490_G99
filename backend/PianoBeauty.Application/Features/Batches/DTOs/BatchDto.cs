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
}

public class BatchDetailDto : BatchDto
{
    public SupplierDto? Supplier { get; set; }
    public int InstrumentCount { get; set; }
    public List<InstrumentSummaryDto> Instruments { get; set; } = new();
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
