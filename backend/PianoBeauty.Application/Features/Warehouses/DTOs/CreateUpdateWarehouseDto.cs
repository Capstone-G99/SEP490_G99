namespace PianoBeauty.Application.Features.Warehouses.DTOs;

public class CreateWarehouseDto
{
    public string WarehouseCode { get; set; } = null!;
    public string WarehouseName { get; set; } = null!;
    public string? Address { get; set; }
    public string Status { get; set; } = "Active";
}

public class UpdateWarehouseDto
{
    public string? Address { get; set; }
    public string Status { get; set; } = "Active";
}
