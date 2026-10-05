namespace PianoBeauty.Application.Features.Batches.DTOs;

public class CreateBatchDto
{
    public string BatchCode { get; set; } = null!;
    public string? Source { get; set; }
    public long? SupplierId { get; set; }
    public DateTime? ReceivedDate { get; set; }
    public string? Notes { get; set; }
}

public class UpdateBatchDto
{
    public string? Source { get; set; }
    public long? SupplierId { get; set; }
    public DateTime? ReceivedDate { get; set; }
    public string? Notes { get; set; }
}
