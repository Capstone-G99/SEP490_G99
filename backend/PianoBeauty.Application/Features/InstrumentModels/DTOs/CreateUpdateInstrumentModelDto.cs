namespace PianoBeauty.Application.Features.InstrumentModels.DTOs;

public class CreateInstrumentModelDto
{
    public long BrandId { get; set; }
    public long InstrumentTypeId { get; set; }
    public string ModelName { get; set; } = null!;
    public string? Description { get; set; }
}

public class UpdateInstrumentModelDto
{
    public long BrandId { get; set; }
    public long InstrumentTypeId { get; set; }
    public string ModelName { get; set; } = null!;
    public string? Description { get; set; }
    public bool IsActive { get; set; }
}
