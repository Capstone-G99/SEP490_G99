namespace PianoBeauty.Application.Features.WarehouseLocations.DTOs;

public class CreateWarehouseLocationDto
{
    public string LocationCode { get; set; } = null!;
    public string? LocationName { get; set; }
    public string? Description { get; set; }
    public string LocationType { get; set; } = "INSTRUMENT"; // "INSTRUMENT" | "SPARE_PART"
    public string? Zone { get; set; }
    public string? Aisle { get; set; }
    public string? Rack { get; set; }
    public int? QuantityBox { get; set; }
}

public class UpdateWarehouseLocationDto
{
    public string? LocationName { get; set; }
    public string? Description { get; set; }
    public string LocationType { get; set; } = "INSTRUMENT";
    public string? Zone { get; set; }
    public string? Aisle { get; set; }
    public string? Rack { get; set; }
    public int? QuantityBox { get; set; }
    public bool IsActive { get; set; } = true;
}

public record UpdateWarehouseLocationLabelsDto(string? Rack, string? LocationName);

