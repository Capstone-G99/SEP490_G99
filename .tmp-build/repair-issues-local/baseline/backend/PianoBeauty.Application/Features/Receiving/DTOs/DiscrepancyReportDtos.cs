namespace PianoBeauty.Application.Features.Receiving.DTOs;

public sealed class CreateQuantityDiscrepancyDto
{
    public string Notes { get; set; } = null!;
}

public sealed class DecideQuantityDiscrepancyDto
{
    public string Decision { get; set; } = null!;
    public string? Notes { get; set; }
}

public sealed class DiscrepancyReportDto
{
    public long DiscrepancyReportId { get; set; }
    public long BatchId { get; set; }
    public string? BatchCode { get; set; }
    public long ReceivingRecordId { get; set; }
    public string? ReceivingCode { get; set; }
    public string Notes { get; set; } = null!;
    public string Status { get; set; } = null!;
    public string? DecisionNotes { get; set; }
    public long CreatedBy { get; set; }
    public string? CreatedByUsername { get; set; }
    public long? ReviewedBy { get; set; }
    public string? ReviewedByUsername { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public long? SupplementalBatchId { get; set; }
    public string? SupplementalBatchCode { get; set; }
    public DateTime CreatedAt { get; set; }
    public IReadOnlyList<ReceivingQuantityComparisonDto> QuantityComparisons { get; set; } = [];
}
