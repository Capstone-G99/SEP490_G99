using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.InstrumentTypes.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.InstrumentTypes.Commands;

public record UpdateInstrumentTypeCommand(long Id, UpdateInstrumentTypeDto Dto) : IRequest<Result<InstrumentTypeDto>>;

public class UpdateInstrumentTypeCommandHandler : IRequestHandler<UpdateInstrumentTypeCommand, Result<InstrumentTypeDto>>
{
    private readonly IInstrumentTypeRepository _repository;

    public UpdateInstrumentTypeCommandHandler(IInstrumentTypeRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<InstrumentTypeDto>> Handle(UpdateInstrumentTypeCommand request, CancellationToken cancellationToken = default)
    {
        var instrumentType = await _repository.GetByIdAsync(request.Id);
        if (instrumentType == null)
        {
            return Result<InstrumentTypeDto>.Failure("Không tìm thấy loại nhạc cụ", 404);
        }

        if (await _repository.ExistsByNameAsync(request.Dto.TypeName, request.Id))
        {
            return Result<InstrumentTypeDto>.Failure("Tên loại nhạc cụ đã tồn tại", 409);
        }

        instrumentType.TypeCode = request.Dto.TypeCode;
        instrumentType.TypeName = request.Dto.TypeName;
        instrumentType.Description = request.Dto.Description;
        instrumentType.IsActive = request.Dto.IsActive;

        await _repository.UpdateAsync(instrumentType);

        var dto = new InstrumentTypeDto
        {
            InstrumentTypeId = instrumentType.InstrumentTypeId,
            TypeCode = instrumentType.TypeCode,
            TypeName = instrumentType.TypeName,
            Description = instrumentType.Description,
            IsActive = instrumentType.IsActive,
            CreatedAt = instrumentType.CreatedAt,
            UpdatedAt = instrumentType.UpdatedAt
        };

        return Result<InstrumentTypeDto>.Success(dto);
    }
}

public class UpdateInstrumentTypeCommandValidator : AbstractValidator<UpdateInstrumentTypeCommand>
{
    public UpdateInstrumentTypeCommandValidator()
    {
        RuleFor(x => x.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");

        RuleFor(x => x.Dto.TypeName)
            .NotEmpty().WithMessage("Tên loại nhạc cụ không được để trống")
            .MaximumLength(150).WithMessage("Tên loại nhạc cụ không được vượt quá 150 ký tự");

        RuleFor(x => x.Dto.TypeCode)
            .MaximumLength(50).WithMessage("Mã loại nhạc cụ không được vượt quá 50 ký tự");

        RuleFor(x => x.Dto.Description)
            .MaximumLength(500).WithMessage("Mô tả không được vượt quá 500 ký tự");
    }
}
