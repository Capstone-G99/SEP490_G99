using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.InstrumentModels.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.InstrumentModels.Commands;

public record UpdateInstrumentModelCommand(long Id, UpdateInstrumentModelDto Dto) : IRequest<Result<InstrumentModelDto>>;

public class UpdateInstrumentModelCommandHandler : IRequestHandler<UpdateInstrumentModelCommand, Result<InstrumentModelDto>>
{
    private readonly IInstrumentModelRepository _modelRepository;
    private readonly IBrandRepository _brandRepository;
    private readonly IInstrumentTypeRepository _typeRepository;

    public UpdateInstrumentModelCommandHandler(
        IInstrumentModelRepository modelRepository,
        IBrandRepository brandRepository,
        IInstrumentTypeRepository typeRepository)
    {
        _modelRepository = modelRepository;
        _brandRepository = brandRepository;
        _typeRepository = typeRepository;
    }

    public async Task<Result<InstrumentModelDto>> Handle(
        UpdateInstrumentModelCommand request,
        CancellationToken cancellationToken = default)
    {
        var model = await _modelRepository.GetByIdAsync(request.Id);
        if (model == null)
        {
            return Result<InstrumentModelDto>.Failure("Không tìm thấy model", 404);
        }

        var brand = await _brandRepository.GetByIdAsync(request.Dto.BrandId);
        if (brand == null)
        {
            return Result<InstrumentModelDto>.Failure("Không tìm thấy thương hiệu", 404);
        }
        if (!brand.IsActive)
        {
            return Result<InstrumentModelDto>.Failure("Không thể chọn thương hiệu đã tạm ngưng", 409);
        }

        var instrumentType = await _typeRepository.GetByIdAsync(request.Dto.InstrumentTypeId);
        if (instrumentType == null)
        {
            return Result<InstrumentModelDto>.Failure("Không tìm thấy loại nhạc cụ", 404);
        }
        if (!instrumentType.IsActive)
        {
            return Result<InstrumentModelDto>.Failure("Không thể chọn loại nhạc cụ đã tạm ngưng", 409);
        }

        if (await _modelRepository.ExistsByBrandAndNameAsync(request.Dto.BrandId, request.Dto.ModelName, request.Id))
        {
            return Result<InstrumentModelDto>.Failure("Model với tên này đã tồn tại cho thương hiệu này", 409);
        }

        model.BrandId = request.Dto.BrandId;
        model.InstrumentTypeId = request.Dto.InstrumentTypeId;
        model.ModelName = request.Dto.ModelName;
        model.Description = request.Dto.Description;
        model.IsActive = request.Dto.IsActive;

        await _modelRepository.UpdateAsync(model);

        var dto = new InstrumentModelDto
        {
            ModelId = model.ModelId,
            BrandId = model.BrandId,
            InstrumentTypeId = model.InstrumentTypeId,
            ModelName = model.ModelName,
            Description = model.Description,
            IsActive = model.IsActive,
            CreatedAt = model.CreatedAt,
            UpdatedAt = model.UpdatedAt
        };

        return Result<InstrumentModelDto>.Success(dto);
    }
}

public class UpdateInstrumentModelCommandValidator : AbstractValidator<UpdateInstrumentModelCommand>
{
    public UpdateInstrumentModelCommandValidator()
    {
        RuleFor(x => x.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");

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
