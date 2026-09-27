using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inspections.DTOs;

namespace PianoBeauty.Application.Features.Inspections.Commands;

public sealed record UpdateInspectionCommand(long Id, UpdateInspectionDto Dto)
    : IRequest<Result<InspectionDto>>;

public sealed class UpdateInspectionCommandHandler
    : IRequestHandler<UpdateInspectionCommand, Result<InspectionDto>>
{
    private readonly IInspectionRepository _inspectionRepository;

    public UpdateInspectionCommandHandler(IInspectionRepository inspectionRepository)
    {
        _inspectionRepository = inspectionRepository;
    }

    public async Task<Result<InspectionDto>> Handle(
        UpdateInspectionCommand request,
        CancellationToken cancellationToken)
    {
        var inspection = await _inspectionRepository.GetByIdAsync(request.Id, cancellationToken);
        if (inspection is null)
        {
            return Result<InspectionDto>.Failure("Không tìm thấy inspection", 404);
        }

        if (!await _inspectionRepository.UserExistsAsync(
                request.Dto.InspectorId,
                cancellationToken))
        {
            return Result<InspectionDto>.Failure("Không tìm thấy inspector đang hoạt động", 404);
        }

        inspection.InspectorId = request.Dto.InspectorId;
        inspection.InspectionType = request.Dto.InspectionType.Trim().ToUpperInvariant();
        inspection.Result = request.Dto.Result.Trim().ToUpperInvariant();
        inspection.InspectionDate = request.Dto.InspectionDate;
        inspection.Notes = request.Dto.Notes?.Trim();

        await _inspectionRepository.UpdateAsync(inspection, cancellationToken);
        var updated = await _inspectionRepository.GetByIdAsync(request.Id, cancellationToken);
        return Result<InspectionDto>.Success(InspectionMappings.ToDto(updated!));
    }
}

public sealed class UpdateInspectionCommandValidator : AbstractValidator<UpdateInspectionCommand>
{
    public UpdateInspectionCommandValidator()
    {
        RuleFor(request => request.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");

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
    }
}
