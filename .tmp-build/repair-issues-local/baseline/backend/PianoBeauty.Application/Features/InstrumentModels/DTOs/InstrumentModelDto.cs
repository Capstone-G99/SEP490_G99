namespace PianoBeauty.Application.Features.InstrumentModels.DTOs;

public class InstrumentModelDto
{
    public long ModelId { get; set; }
    public long BrandId { get; set; }
    public long InstrumentTypeId { get; set; }
    public string ModelName { get; set; } = null!;
    public string? Description { get; set; }
    public bool IsActive { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class InstrumentModelDetailDto : InstrumentModelDto
{
    public BrandDto? Brand { get; set; }
    public InstrumentTypeDto? InstrumentType { get; set; }
    public int InstrumentCount { get; set; }
}

public class BrandDto
{
    public long BrandId { get; set; }
    public string BrandName { get; set; } = null!;
}

public class InstrumentTypeDto
{
    public long InstrumentTypeId { get; set; }
    public string TypeName { get; set; } = null!;
}
