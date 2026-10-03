using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Brands.DTOs;

namespace PianoBeauty.Application.Features.Brands.Queries;

public record GetAllBrandsQuery(bool? IsActive = null) : IRequest<Result<IReadOnlyList<BrandDto>>>;

public class GetAllBrandsQueryHandler : IRequestHandler<GetAllBrandsQuery, Result<IReadOnlyList<BrandDto>>>
{
    private readonly IBrandRepository _repository;

    public GetAllBrandsQueryHandler(IBrandRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<IReadOnlyList<BrandDto>>> Handle(GetAllBrandsQuery request, CancellationToken cancellationToken = default)
    {
        var brands = await _repository.GetAllAsync();

        if (request.IsActive.HasValue)
        {
            brands = brands.Where(b => b.IsActive == request.IsActive.Value).ToList();
        }

        var dtos = brands.Select(b => new BrandDto
        {
            BrandId = b.BrandId,
            BrandCode = b.BrandCode,
            BrandName = b.BrandName,
            Description = b.Description,
            IsActive = b.IsActive,
            CreatedAt = b.CreatedAt,
            UpdatedAt = b.UpdatedAt
        }).ToList();

        return Result<IReadOnlyList<BrandDto>>.Success(dtos);
    }
}
