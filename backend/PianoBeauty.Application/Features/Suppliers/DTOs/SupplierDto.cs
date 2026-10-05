namespace PianoBeauty.Application.Features.Suppliers.DTOs;

public class SupplierDto
{
    public long SupplierId { get; set; }
    public string? SupplierCode { get; set; }
    public string SupplierName { get; set; } = null!;
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? Address { get; set; }
    public string Status { get; set; } = null!;
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class SupplierDetailDto : SupplierDto
{
    public int BatchCount { get; set; }
    public int InstrumentCount { get; set; }
}
