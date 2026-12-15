using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inspections.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Inspections.Commands;

public sealed record CreateInspectionItemCommand(CreateInspectionItemDto Dto)
    : IRequest<Result<InspectionItemDto>>;

public sealed class CreateInspectionItemCommandHandler
    : IRequestHandler<CreateInspectionItemCommand, Result<InspectionItemDto>>
{
    private readonly IInspectionRepository _inspectionRepository;
    private readonly IInspectionItemRepository _itemRepository;

    public CreateInspectionItemCommandHandler(
        IInspectionRepository inspectionRepository,
        IInspectionItemRepository itemRepository)
    {
        _inspectionRepository = inspectionRepository;
        _itemRepository = itemRepository;
    }

    public async Task<Result<InspectionItemDto>> Handle(
        CreateInspectionItemCommand request,
        CancellationToken cancellationToken)
    {
        if (await _inspectionRepository.GetByIdAsync(
                request.Dto.InspectionId,
                cancellationToken) is null)
        {
            return Result<InspectionItemDto>.Failure("Không tìm thấy inspection", 404);
        }

        var item = await _itemRepository.AddAsync(new InspectionItem
        {
            InspectionId = request.Dto.InspectionId,
            Criterion = request.Dto.Criterion.Trim(),
            Result = request.Dto.Result.Trim().ToUpperInvariant(),
            Notes = request.Dto.Notes?.Trim()
        }, cancellationToken);

        return Result<InspectionItemDto>.Success(InspectionMappings.ToItemDto(item), 201);
    }
}

public sealed class CreateInspectionItemCommandValidator
    : AbstractValidator<CreateInspectionItemCommand>
{
    public CreateInspectionItemCommandValidator()
    {
        RuleFor(request => request.Dto.InspectionId)
            .GreaterThan(0).WithMessage("Inspection không hợp lệ");

        RuleFor(request => request.Dto.Criterion)
            .NotEmpty().WithMessage("Tiêu chí không được để trống")
            .MaximumLength(255).WithMessage("Tiêu chí không được vượt quá 255 ký tự");

        RuleFor(request => request.Dto.Result)
            .Must(InspectionRules.IsValidResult)
            .WithMessage("Result chỉ nhận PASSED hoặc FAILED");

        RuleFor(request => request.Dto.Notes)
            .MaximumLength(1000).WithMessage("Ghi chú không được vượt quá 1000 ký tự");
    }
}
