namespace PianoBeauty.Application.Features.InstrumentTypes.DTOs;

public class CreateInstrumentTypeDto
{
    public string TypeName { get; set; } = null!;
    public string? Description { get; set; }
}

public class UpdateInstrumentTypeDto
{
    public string TypeName { get; set; } = null!;
    public string? Description { get; set; }
    public bool IsActive { get; set; }
}
