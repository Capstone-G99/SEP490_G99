using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inspections.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Inspections.Commands;

public sealed record CreateInspectionCommand(CreateInspectionDto Dto)
    : IRequest<Result<InspectionDto>>;

public sealed class CreateInspectionCommandHandler
    : IRequestHandler<CreateInspectionCommand, Result<InspectionDto>>
{
    private readonly IInspectionRepository _inspectionRepository;

    public CreateInspectionCommandHandler(IInspectionRepository inspectionRepository)
    {
        _inspectionRepository = inspectionRepository;
    }

    public async Task<Result<InspectionDto>> Handle(
        CreateInspectionCommand request,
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

        var inspection = await _inspectionRepository.AddAsync(new Inspection
        {
            InstrumentId = request.Dto.InstrumentId,
            InspectorId = request.Dto.InspectorId,
            InspectionType = request.Dto.InspectionType.Trim().ToUpperInvariant(),
            Result = request.Dto.Result.Trim().ToUpperInvariant(),
            InspectionDate = request.Dto.InspectionDate,
            Notes = request.Dto.Notes?.Trim()
        }, cancellationToken);

        var created = await _inspectionRepository.GetByIdAsync(
            inspection.InspectionId,
            cancellationToken);

        return Result<InspectionDto>.Success(InspectionMappings.ToDto(created!), 201);
    }
}

public sealed class CreateInspectionCommandValidator : AbstractValidator<CreateInspectionCommand>
{
    public CreateInspectionCommandValidator()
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
    }
}
