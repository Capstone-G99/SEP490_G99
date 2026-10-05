namespace PianoBeauty.Application.Features.InstrumentTypes.DTOs;

public class InstrumentTypeDto
{
    public long InstrumentTypeId { get; set; }
    public string? TypeCode { get; set; }
    public string TypeName { get; set; } = null!;
    public string? Description { get; set; }
    public bool IsActive { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class InstrumentTypeDetailDto : InstrumentTypeDto
{
    public int ModelCount { get; set; }
    public int InstrumentCount { get; set; }
}
