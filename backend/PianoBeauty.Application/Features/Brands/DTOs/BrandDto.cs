namespace PianoBeauty.Application.Features.Brands.DTOs;

public class BrandDto
{
    public long BrandId { get; set; }
    public string? BrandCode { get; set; }
    public string BrandName { get; set; } = null!;
    public string? Description { get; set; }
    public bool IsActive { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class BrandDetailDto : BrandDto
{
    public int ModelCount { get; set; }
    public int InstrumentCount { get; set; }
}
