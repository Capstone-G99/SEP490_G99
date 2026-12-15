namespace PianoBeauty.Application.Features.Receiving.DTOs;

public sealed class AccessoryLocationDto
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
}
