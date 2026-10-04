using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inspections.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Inspections.Commands;

public sealed record CompleteInspectionCommand(CompleteInspectionDto Dto)
    : IRequest<Result<InspectionDto>>;

public sealed class CompleteInspectionCommandHandler
    : IRequestHandler<CompleteInspectionCommand, Result<InspectionDto>>
{
    private readonly IInspectionRepository _inspectionRepository;

    public CompleteInspectionCommandHandler(IInspectionRepository inspectionRepository)
    {
        _inspectionRepository = inspectionRepository;
    }

    public async Task<Result<InspectionDto>> Handle(
        CompleteInspectionCommand request,
        CancellationToken cancellationToken)
    {
        if (!await _inspectionRepository.InstrumentExistsAsync(
                request.Dto.InstrumentId,
                cancellationToken))
        {
            return Result<InspectionDto>.Failure("Không tìm thấy instrument", 404);
        }

        if (!await _inspectionRepository.UserExistsAsync(
                request.Dto.InspectorId,
                cancellationToken))
        {
            return Result<InspectionDto>.Failure("Không tìm thấy inspector đang hoạt động", 404);
        }

        var inspection = new Inspection
        {
            InstrumentId = request.Dto.InstrumentId,
            InspectorId = request.Dto.InspectorId,
            InspectionType = request.Dto.InspectionType.Trim().ToUpperInvariant(),
            Result = request.Dto.Result.Trim().ToUpperInvariant(),
            InspectionDate = request.Dto.InspectionDate,
            Notes = request.Dto.Notes?.Trim()
        };

        var items = request.Dto.Items
            .Select(item => new InspectionItem
            {
                Criterion = item.Criterion.Trim(),
                Result = item.Result.Trim().ToUpperInvariant(),
                Notes = item.Notes?.Trim()
            })
            .ToList();

        await _inspectionRepository.CompleteAsync(
            inspection,
            items,
            cancellationToken);

        var completed = await _inspectionRepository.GetByIdAsync(
            inspection.InspectionId,
            cancellationToken);

        return Result<InspectionDto>.Success(
            InspectionMappings.ToDto(completed!),
            201);
    }
}

public sealed class CompleteInspectionCommandValidator
    : AbstractValidator<CompleteInspectionCommand>
{
    public CompleteInspectionCommandValidator()
    {
        RuleFor(request => request.Dto.InstrumentId)
            .GreaterThan(0).WithMessage("Instrument không hợp lệ");

        RuleFor(request => request.Dto.InspectorId)
            .GreaterThan(0).WithMessage("Inspector không hợp lệ");

        RuleFor(request => request.Dto.InspectionType)
            .NotEmpty().WithMessage("Loại inspection không được để trống")
            .MaximumLength(50).WithMessage("Loại inspection không được vượt quá 50 ký tự");

        RuleFor(request => request.Dto.Result)
            .Must(InspectionRules.IsValidResult)
            .WithMessage("Result chỉ nhận PASSED hoặc FAILED");

        RuleFor(request => request.Dto.InspectionDate)
            .NotEmpty().WithMessage("Ngày inspection không được để trống");

        RuleFor(request => request.Dto.Notes)
            .MaximumLength(1000).WithMessage("Ghi chú không được vượt quá 1000 ký tự");

        RuleFor(request => request.Dto.Items)
            .NotEmpty().WithMessage("Inspection phải có ít nhất một tiêu chí")
            .Must(HaveUniqueCriteria)
            .WithMessage("Các tiêu chí trong cùng inspection không được trùng nhau");

        RuleForEach(request => request.Dto.Items)
            .SetValidator(new CompleteInspectionItemValidator());
    }

    private static bool HaveUniqueCriteria(
        IReadOnlyList<CompleteInspectionItemDto>? items)
    {
        if (items is null)
        {
            return false;
        }

        return items
            .Where(item => !string.IsNullOrWhiteSpace(item.Criterion))
            .Select(item => item.Criterion.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Count() == items.Count;
    }
}

public sealed class CompleteInspectionItemValidator
    : AbstractValidator<CompleteInspectionItemDto>
{
    public CompleteInspectionItemValidator()
    {
        RuleFor(item => item.Criterion)
            .NotEmpty().WithMessage("Tiêu chí không được để trống")
            .MaximumLength(255).WithMessage("Tiêu chí không được vượt quá 255 ký tự");

        RuleFor(item => item.Result)
            .Must(InspectionRules.IsValidResult)
            .WithMessage("Result của tiêu chí chỉ nhận PASSED hoặc FAILED");

        RuleFor(item => item.Notes)
            .MaximumLength(1000).WithMessage("Ghi chú tiêu chí không được vượt quá 1000 ký tự");
    }
}
