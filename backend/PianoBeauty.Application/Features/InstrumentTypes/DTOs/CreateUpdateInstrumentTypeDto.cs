namespace PianoBeauty.Application.Features.InstrumentTypes.DTOs;

public class CreateInstrumentTypeDto
{
    public string? TypeCode { get; set; }
    public string TypeName { get; set; } = null!;
    public string? Description { get; set; }
}

public class UpdateInstrumentTypeDto
{
    public string? TypeCode { get; set; }
    public string TypeName { get; set; } = null!;
    public string? Description { get; set; }
    public bool IsActive { get; set; }
}
