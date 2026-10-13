namespace PianoBeauty.Application.Features.WarehouseLocations.DTOs;

public class LocationContainerDto
{
    public string ContainerName { get; set; } = null!;
    public long? ReceivingRecordId { get; set; }
    public string? ReceivingCode { get; set; }
    public int Quantity { get; set; }
    public string? ItemName { get; set; }
    public DateTime? ReceivedAt { get; set; }
}

public class WarehouseLocationDto
{
    public long LocationId { get; set; }
    public string LocationCode { get; set; } = null!;
    public string? LocationName { get; set; }
    public string? Description { get; set; }
    public string LocationType { get; set; } = "INSTRUMENT";
    public string? Zone { get; set; }
    public string? Aisle { get; set; }
    public string? Rack { get; set; }
    public int? QuantityBox { get; set; }
    public bool IsActive { get; set; }
    public IReadOnlyList<LocationContainerDto> Containers { get; set; } = Array.Empty<LocationContainerDto>();
}

public class WarehouseLocationDetailDto : WarehouseLocationDto
{
    public int InstrumentCount { get; set; }
    public int SparePartCount { get; set; }
}

/// <summary>
/// DTO trả về cho dropdown chọn vị trí nhập hàng.
/// Kèm số lượng Instrument đang cất tại mỗi vị trí để gợi ý chỗ trống.
/// </summary>
public class WarehouseLocationOptionDto
{
    public long LocationId { get; set; }
    public string LocationCode { get; set; } = null!;
    public string? LocationName { get; set; }
    public string LocationType { get; set; } = "INSTRUMENT";
    public string? Zone { get; set; }
    public string? Aisle { get; set; }
    public string? Rack { get; set; }
    public int? QuantityBox { get; set; }
    public int InstrumentCount { get; set; }
    public int BoxCount { get; set; }
}
