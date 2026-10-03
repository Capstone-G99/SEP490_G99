using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Brands.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Brands.Commands;

public record UpdateBrandCommand(long Id, UpdateBrandDto Dto) : IRequest<Result<BrandDto>>;

public class UpdateBrandCommandHandler : IRequestHandler<UpdateBrandCommand, Result<BrandDto>>
{
    private readonly IBrandRepository _repository;

    public UpdateBrandCommandHandler(IBrandRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<BrandDto>> Handle(UpdateBrandCommand request, CancellationToken cancellationToken = default)
    {
        var brand = await _repository.GetByIdAsync(request.Id);
        if (brand == null)
        {
            return Result<BrandDto>.Failure("Không tìm thấy thương hiệu", 404);
        }

        if (await _repository.ExistsByNameAsync(request.Dto.BrandName, request.Id))
        {
            return Result<BrandDto>.Failure("Tên thương hiệu đã tồn tại", 409);
        }

        brand.BrandCode = request.Dto.BrandCode;
        brand.BrandName = request.Dto.BrandName;
        brand.Description = request.Dto.Description;
        brand.IsActive = request.Dto.IsActive;

        await _repository.UpdateAsync(brand);

        var dto = new BrandDto
        {
            BrandId = brand.BrandId,
            BrandCode = brand.BrandCode,
            BrandName = brand.BrandName,
            Description = brand.Description,
            IsActive = brand.IsActive,
            CreatedAt = brand.CreatedAt,
            UpdatedAt = brand.UpdatedAt
        };

        return Result<BrandDto>.Success(dto);
    }
}

public class UpdateBrandCommandValidator : AbstractValidator<UpdateBrandCommand>
{
    public UpdateBrandCommandValidator()
    {
        RuleFor(x => x.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");

        RuleFor(x => x.Dto.BrandName)
            .NotEmpty().WithMessage("Tên thương hiệu không được để trống")
            .MaximumLength(150).WithMessage("Tên thương hiệu không được vượt quá 150 ký tự");

        RuleFor(x => x.Dto.BrandCode)
            .MaximumLength(50).WithMessage("Mã thương hiệu không được vượt quá 50 ký tự");

        RuleFor(x => x.Dto.Description)
            .MaximumLength(500).WithMessage("Mô tả không được vượt quá 500 ký tự");
    }
}
