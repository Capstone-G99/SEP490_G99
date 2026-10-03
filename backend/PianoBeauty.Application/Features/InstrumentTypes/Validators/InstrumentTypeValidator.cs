using FluentValidation;
using PianoBeauty.Application.Features.InstrumentTypes.DTOs;

namespace PianoBeauty.Application.Features.InstrumentTypes.Validators;

public class CreateInstrumentTypeDtoValidator : AbstractValidator<CreateInstrumentTypeDto>
{
    public CreateInstrumentTypeDtoValidator()
    {
        RuleFor(x => x.TypeName)
            .NotEmpty().WithMessage("Tên loại nhạc cụ không được để trống")
            .MaximumLength(150).WithMessage("Tên loại nhạc cụ không được vượt quá 150 ký tự");

        RuleFor(x => x.TypeCode)
            .MaximumLength(50).WithMessage("Mã loại nhạc cụ không được vượt quá 50 ký tự");

        RuleFor(x => x.Description)
            .MaximumLength(500).WithMessage("Mô tả không được vượt quá 500 ký tự");
    }
}

public class UpdateInstrumentTypeDtoValidator : AbstractValidator<UpdateInstrumentTypeDto>
{
    public UpdateInstrumentTypeDtoValidator()
    {
        RuleFor(x => x.TypeName)
            .NotEmpty().WithMessage("Tên loại nhạc cụ không được để trống")
            .MaximumLength(150).WithMessage("Tên loại nhạc cụ không được vượt quá 150 ký tự");

        RuleFor(x => x.TypeCode)
            .MaximumLength(50).WithMessage("Mã loại nhạc cụ không được vượt quá 50 ký tự");

        RuleFor(x => x.Description)
            .MaximumLength(500).WithMessage("Mô tả không được vượt quá 500 ký tự");
    }
}
