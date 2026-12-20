namespace PianoBeauty.Domain.Entities;

public sealed class SalesContractOriginalPdf
{
    public long ContractId { get; set; }
    public string FileName { get; set; } = null!;
    public string ContentType { get; set; } = "application/pdf";
    public string? StoragePath { get; set; }
    public byte[]? LegacyContent { get; set; }
    public DateTime UpdatedAt { get; set; }
    public SalesContract Contract { get; set; } = null!;
}
