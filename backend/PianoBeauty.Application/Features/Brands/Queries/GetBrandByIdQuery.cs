using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Brands.DTOs;

namespace PianoBeauty.Application.Features.Brands.Queries;

public record GetBrandByIdQuery(long Id) : IRequest<Result<BrandDetailDto>>;

public class GetBrandByIdQueryHandler : IRequestHandler<GetBrandByIdQuery, Result<BrandDetailDto>>
{
    private readonly IBrandRepository _brandRepository;
    private readonly IInstrumentModelRepository _modelRepository;

    public GetBrandByIdQueryHandler(IBrandRepository brandRepository, IInstrumentModelRepository modelRepository)
    {
        _brandRepository = brandRepository;
        _modelRepository = modelRepository;
    }

    public async Task<Result<BrandDetailDto>> Handle(GetBrandByIdQuery request, CancellationToken cancellationToken)
    {
        var brand = await _brandRepository.GetByIdAsync(request.Id);
        if (brand == null)
        {
            return Result<BrandDetailDto>.Failure("Không tìm thấy thương hiệu", 404);
        }

        var models = await _modelRepository.GetByBrandIdAsync(request.Id);
        var modelCount = models.Count;

        var dto = new BrandDetailDto
        {
            BrandId = brand.BrandId,
            BrandCode = brand.BrandCode,
            BrandName = brand.BrandName,
            Description = brand.Description,
            IsActive = brand.IsActive,
            CreatedAt = brand.CreatedAt,
            UpdatedAt = brand.UpdatedAt,
            ModelCount = modelCount,
            InstrumentCount = 0
        };

        return Result<BrandDetailDto>.Success(dto);
    }
}
