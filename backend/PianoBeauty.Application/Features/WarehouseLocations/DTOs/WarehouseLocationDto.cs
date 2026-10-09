namespace PianoBeauty.Application.Features.WarehouseLocations.DTOs;

public class WarehouseLocationDto
{
    public long LocationId { get; set; }
    public long WarehouseId { get; set; }
    public string LocationCode { get; set; } = null!;
    public string? LocationName { get; set; }
    public string? Description { get; set; }
    public bool IsActive { get; set; }
}

public class WarehouseLocationDetailDto : WarehouseLocationDto
{
    public WarehouseSummaryDto? Warehouse { get; set; }
    public int InstrumentCount { get; set; }
}

/// <summary>
/// DTO trả về cho dropdown chọn vị trí nhập hàng.
/// Kèm số lượng Instrument đang cất tại mỗi vị trí để gợi ý chỗ trống.
/// </summary>
public class WarehouseLocationOptionDto
{
    public long LocationId { get; set; }
    public long WarehouseId { get; set; }
    public string LocationCode { get; set; } = null!;
    public string? LocationName { get; set; }
    public int InstrumentCount { get; set; }
}

public class WarehouseSummaryDto
{
    public long WarehouseId { get; set; }
    public string WarehouseName { get; set; } = null!;
}
