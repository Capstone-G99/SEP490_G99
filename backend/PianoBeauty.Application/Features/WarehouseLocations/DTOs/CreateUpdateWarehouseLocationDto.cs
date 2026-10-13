namespace PianoBeauty.Application.Features.WarehouseLocations.DTOs;

public class CreateWarehouseLocationDto
{
    public long WarehouseId { get; set; }
    public string StorageType { get; set; } = null!;
    public string ZoneCode { get; set; } = null!;
    public string AisleCode { get; set; } = null!;
    public string? RackCode { get; set; }
    public string? BinCode { get; set; }
    public string? LocationName { get; set; }
    public string? Description { get; set; }
}

public class UpdateWarehouseLocationDto
{
    public string? LocationName { get; set; }
    public string? Description { get; set; }
    public bool IsActive { get; set; }
}
