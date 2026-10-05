namespace PianoBeauty.Application.Features.Brands.DTOs;

public class CreateBrandDto
{
    public string? BrandCode { get; set; }
    public string BrandName { get; set; } = null!;
    public string? Description { get; set; }
}

public class UpdateBrandDto
{
    public string? BrandCode { get; set; }
    public string BrandName { get; set; } = null!;
    public string? Description { get; set; }
    public bool IsActive { get; set; }
}
