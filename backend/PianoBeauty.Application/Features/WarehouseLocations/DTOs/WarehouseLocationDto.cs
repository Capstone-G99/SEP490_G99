namespace PianoBeauty.Application.Features.WarehouseLocations.DTOs;

public class LocationContainerDto
{
    public long? ReceivingQuantityEntryId { get; set; }
    public string ContainerName { get; set; } = null!;
    public string? BoxCode { get; set; }
    public string? Notes { get; set; }
    public long? ReceivingRecordId { get; set; }
    public string? ReceivingCode { get; set; }
    public int Quantity { get; set; }
    public string? ItemName { get; set; }
    public DateTime? ReceivedAt { get; set; }
}

public static class LocationContainerMapper
{
    public static IReadOnlyList<LocationContainerDto> MapContainers(
        IEnumerable<(long LocationId, long ReceivingQuantityEntryId, string ContainerName, string? Notes, long ReceivingRecordId, string? ReceivingCode, int Quantity, string? ItemName, DateTime ReceivedAt)> containerTuples)
    {
        var list = containerTuples.ToList();
        var nameCounts = list
            .GroupBy(x => x.ContainerName.Trim().ToUpperInvariant())
                             .ToDictionary(k => k.Key, k => k.Count());
        var nameIndex = new Dictionary<string, int>();

        return list
            .Select(c =>
        {
            var key = c.ContainerName.Trim().ToUpperInvariant();
            var count = nameCounts[key];
            var idx = nameIndex.TryGetValue(key, out var cur) ? cur + 1 : 1;
            nameIndex[key] = idx;

            string? boxCode = null;
            if (!string.IsNullOrWhiteSpace(c.Notes) && c.Notes.Contains("Mã thùng:"))
            {
                var parts = c.Notes.Split("Mã thùng:");
                if (parts.Length > 1)
                {
                    boxCode = parts[1].Split(';')[0].Split('\n')[0].Trim();
                }
            }

            var displayName = c.ContainerName;
            if (!string.IsNullOrEmpty(boxCode))
            {
                displayName = $"{c.ContainerName} ({boxCode})";
            }
            else if (count > 1)
            {
                displayName = $"{c.ContainerName} (Thùng {idx})";
            }

            return new LocationContainerDto
            {
                ReceivingQuantityEntryId = c.ReceivingQuantityEntryId,
                ContainerName = displayName,
                BoxCode = boxCode ?? (count > 1 ? $"Thùng {idx}" : null),
                Notes = c.Notes,
                ReceivingRecordId = c.ReceivingRecordId,
                ReceivingCode = c.ReceivingCode,
                Quantity = c.Quantity,
                ItemName = c.ItemName,
                ReceivedAt = c.ReceivedAt
            };
        })
            .ToList();
    }
}

public sealed record InstrumentLocationHoldDto(
    long InstrumentId,
    string InstrumentName,
    string? SerialNumber,
    string Reason);

public class WarehouseLocationDto
{
    public IReadOnlyList<LocationPartStockDto> PartStock { get; set; } = Array.Empty<LocationPartStockDto>();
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
    public InstrumentLocationHoldDto? InstrumentHold { get; set; }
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
    public string? Description { get; set; }
    public long LocationId { get; set; }
    public string LocationCode { get; set; } = null!;
    public string? LocationName { get; set; }
    public string LocationType { get; set; } = "INSTRUMENT";
    public string? Zone { get; set; }
    public string? Aisle { get; set; }
    public string? Rack { get; set; }
    public int? QuantityBox { get; set; }
    public bool IsActive { get; set; }
    public int InstrumentCount { get; set; }
    public int BoxCount { get; set; }
    public InstrumentLocationHoldDto? InstrumentHold { get; set; }
}
