using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.InstrumentTypes.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.InstrumentTypes.Commands;

public record CreateInstrumentTypeCommand(CreateInstrumentTypeDto Dto) : IRequest<Result<InstrumentTypeDto>>;

public class CreateInstrumentTypeCommandHandler : IRequestHandler<CreateInstrumentTypeCommand, Result<InstrumentTypeDto>>
{
    private readonly IInstrumentTypeRepository _repository;

    public CreateInstrumentTypeCommandHandler(IInstrumentTypeRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<InstrumentTypeDto>> Handle(CreateInstrumentTypeCommand request, CancellationToken cancellationToken = default)
    {
        if (await _repository.ExistsByNameAsync(request.Dto.TypeName))
        {
            return Result<InstrumentTypeDto>.Failure("Loại nhạc cụ với tên này đã tồn tại", 409);
        }

        if (!string.IsNullOrEmpty(request.Dto.TypeCode) &&
            await _repository.ExistsByNameAsync(request.Dto.TypeName))
        {
            return Result<InstrumentTypeDto>.Failure("Mã loại nhạc cụ đã tồn tại", 409);
        }

        var instrumentType = new InstrumentType
        {
            TypeCode = request.Dto.TypeCode,
            TypeName = request.Dto.TypeName,
            Description = request.Dto.Description,
            IsActive = true
        };

        var created = await _repository.AddAsync(instrumentType);

        var dto = new InstrumentTypeDto
        {
            InstrumentTypeId = created.InstrumentTypeId,
            TypeCode = created.TypeCode,
            TypeName = created.TypeName,
            Description = created.Description,
            IsActive = created.IsActive,
            CreatedAt = created.CreatedAt,
            UpdatedAt = created.UpdatedAt
        };

        return Result<InstrumentTypeDto>.Success(dto, 201);
    }
}

public class CreateInstrumentTypeCommandValidator : AbstractValidator<CreateInstrumentTypeCommand>
{
    public CreateInstrumentTypeCommandValidator()
    {
        RuleFor(x => x.Dto.TypeName)
            .NotEmpty().WithMessage("Tên loại nhạc cụ không được để trống")
            .MaximumLength(150).WithMessage("Tên loại nhạc cụ không được vượt quá 150 ký tự");

        RuleFor(x => x.Dto.TypeCode)
            .MaximumLength(50).WithMessage("Mã loại nhạc cụ không được vượt quá 50 ký tự");

        RuleFor(x => x.Dto.Description)
            .MaximumLength(500).WithMessage("Mô tả không được vượt quá 500 ký tự");
    }
}
