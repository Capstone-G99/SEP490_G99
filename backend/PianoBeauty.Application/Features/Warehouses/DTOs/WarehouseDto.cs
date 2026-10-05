namespace PianoBeauty.Application.Features.Warehouses.DTOs;

public class WarehouseDto
{
    public long WarehouseId { get; set; }
    public string WarehouseCode { get; set; } = null!;
    public string WarehouseName { get; set; } = null!;
    public string? Address { get; set; }
    public string Status { get; set; } = null!;
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class WarehouseDetailDto : WarehouseDto
{
    public int LocationCount { get; set; }
    public int InstrumentCount { get; set; }
    public List<WarehouseLocationSummaryDto> Locations { get; set; } = new();
}

public class WarehouseLocationSummaryDto
{
    public long LocationId { get; set; }
    public string LocationCode { get; set; } = null!;
    public string? LocationName { get; set; }
    public bool IsActive { get; set; }
}
