namespace PianoBeauty.Application.Features.Suppliers.DTOs;

public class CreateSupplierDto
{
    public string? SupplierCode { get; set; }
    public string SupplierName { get; set; } = null!;
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? Address { get; set; }
    public string Status { get; set; } = "Active";
}

public class UpdateSupplierDto
{
    public string? SupplierCode { get; set; }
    public string SupplierName { get; set; } = null!;
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? Address { get; set; }
    public string Status { get; set; } = "Active";
}
