using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.InstrumentModels.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.InstrumentModels.Commands;

public record CreateInstrumentModelCommand(CreateInstrumentModelDto Dto) : IRequest<Result<InstrumentModelDto>>;

public class CreateInstrumentModelCommandHandler : IRequestHandler<CreateInstrumentModelCommand, Result<InstrumentModelDto>>
{
    private readonly IInstrumentModelRepository _modelRepository;
    private readonly IBrandRepository _brandRepository;
    private readonly IInstrumentTypeRepository _typeRepository;

    public CreateInstrumentModelCommandHandler(
        IInstrumentModelRepository modelRepository,
        IBrandRepository brandRepository,
        IInstrumentTypeRepository typeRepository)
    {
        _modelRepository = modelRepository;
        _brandRepository = brandRepository;
        _typeRepository = typeRepository;
    }

    public async Task<Result<InstrumentModelDto>> Handle(CreateInstrumentModelCommand request, CancellationToken cancellationToken = default)
    {
        if (!await _brandRepository.ExistsAsync(request.Dto.BrandId))
        {
            return Result<InstrumentModelDto>.Failure("Không tìm thấy thương hiệu", 404);
        }

        if (!await _typeRepository.ExistsAsync(request.Dto.InstrumentTypeId))
        {
            return Result<InstrumentModelDto>.Failure("Không tìm thấy loại nhạc cụ", 404);
        }

        if (await _modelRepository.ExistsByBrandAndNameAsync(request.Dto.BrandId, request.Dto.ModelName))
        {
            return Result<InstrumentModelDto>.Failure("Model với tên này đã tồn tại cho thương hiệu này", 409);
        }

        var model = new InstrumentModel
        {
            BrandId = request.Dto.BrandId,
            InstrumentTypeId = request.Dto.InstrumentTypeId,
            ModelName = request.Dto.ModelName,
            Description = request.Dto.Description,
            IsActive = true
        };

        var created = await _modelRepository.AddAsync(model);

        var dto = new InstrumentModelDto
        {
            ModelId = created.ModelId,
            BrandId = created.BrandId,
            InstrumentTypeId = created.InstrumentTypeId,
            ModelName = created.ModelName,
            Description = created.Description,
            IsActive = created.IsActive,
            CreatedAt = created.CreatedAt,
            UpdatedAt = created.UpdatedAt
        };

        return Result<InstrumentModelDto>.Success(dto, 201);
    }
}

public class CreateInstrumentModelCommandValidator : AbstractValidator<CreateInstrumentModelCommand>
{
    public CreateInstrumentModelCommandValidator()
    {
        RuleFor(x => x.Dto.BrandId)
            .GreaterThan(0).WithMessage("Thương hiệu không hợp lệ");

        RuleFor(x => x.Dto.InstrumentTypeId)
            .GreaterThan(0).WithMessage("Loại nhạc cụ không hợp lệ");

        RuleFor(x => x.Dto.ModelName)
            .NotEmpty().WithMessage("Tên model không được để trống")
            .MaximumLength(150).WithMessage("Tên model không được vượt quá 150 ký tự");

        RuleFor(x => x.Dto.Description)
            .MaximumLength(500).WithMessage("Mô tả không được vượt quá 500 ký tự");
    }
}
