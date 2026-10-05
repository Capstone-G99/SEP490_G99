namespace PianoBeauty.Application.Features.WarehouseLocations.DTOs;

public class CreateWarehouseLocationDto
{
    public long WarehouseId { get; set; }
    public string LocationCode { get; set; } = null!;
    public string? LocationName { get; set; }
    public string? Description { get; set; }
}

public class UpdateWarehouseLocationDto
{
    public string? LocationName { get; set; }
    public string? Description { get; set; }
    public bool IsActive { get; set; }
}
