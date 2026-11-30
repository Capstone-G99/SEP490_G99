namespace PianoBeauty.Domain.Entities;

public sealed class SalesContractOriginalPdf
{
    public long ContractId { get; set; }
    public string FileName { get; set; } = null!;
    public string ContentType { get; set; } = "application/pdf";
    public byte[] Content { get; set; } = [];
    public DateTime UpdatedAt { get; set; }
    public SalesContract Contract { get; set; } = null!;
}
