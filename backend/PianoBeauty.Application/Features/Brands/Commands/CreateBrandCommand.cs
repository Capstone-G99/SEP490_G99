using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Brands.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Brands.Commands;

public record CreateBrandCommand(CreateBrandDto Dto) : IRequest<Result<BrandDto>>;

public class CreateBrandCommandHandler : IRequestHandler<CreateBrandCommand, Result<BrandDto>>
{
    private readonly IBrandRepository _repository;

    public CreateBrandCommandHandler(IBrandRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<BrandDto>> Handle(CreateBrandCommand request, CancellationToken cancellationToken = default)
    {
        if (await _repository.ExistsByNameAsync(request.Dto.BrandName))
        {
            return Result<BrandDto>.Failure("Thương hiệu với tên này đã tồn tại", 409);
        }

        var brand = new Brand
        {
            BrandCode = request.Dto.BrandCode,
            BrandName = request.Dto.BrandName,
            Description = request.Dto.Description,
            IsActive = true
        };

        var created = await _repository.AddAsync(brand);

        var dto = new BrandDto
        {
            BrandId = created.BrandId,
            BrandCode = created.BrandCode,
            BrandName = created.BrandName,
            Description = created.Description,
            IsActive = created.IsActive,
            CreatedAt = created.CreatedAt,
            UpdatedAt = created.UpdatedAt
        };

        return Result<BrandDto>.Success(dto, 201);
    }
}

public class CreateBrandCommandValidator : AbstractValidator<CreateBrandCommand>
{
    public CreateBrandCommandValidator()
    {
        RuleFor(x => x.Dto.BrandName)
            .NotEmpty().WithMessage("Tên thương hiệu không được để trống")
            .MaximumLength(150).WithMessage("Tên thương hiệu không được vượt quá 150 ký tự");

        RuleFor(x => x.Dto.BrandCode)
            .MaximumLength(50).WithMessage("Mã thương hiệu không được vượt quá 50 ký tự");

        RuleFor(x => x.Dto.Description)
            .MaximumLength(500).WithMessage("Mô tả không được vượt quá 500 ký tự");
    }
}
