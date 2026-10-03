using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inspections.DTOs;

namespace PianoBeauty.Application.Features.Inspections.Commands;

public sealed record UpdateInspectionItemCommand(long Id, UpdateInspectionItemDto Dto)
    : IRequest<Result<InspectionItemDto>>;

public sealed class UpdateInspectionItemCommandHandler
    : IRequestHandler<UpdateInspectionItemCommand, Result<InspectionItemDto>>
{
    private readonly IInspectionItemRepository _itemRepository;

    public UpdateInspectionItemCommandHandler(IInspectionItemRepository itemRepository)
    {
        _itemRepository = itemRepository;
    }

    public async Task<Result<InspectionItemDto>> Handle(
        UpdateInspectionItemCommand request,
        CancellationToken cancellationToken)
    {
        var item = await _itemRepository.GetByIdAsync(request.Id, cancellationToken);
        if (item is null)
        {
            return Result<InspectionItemDto>.Failure("Không tìm thấy inspection item", 404);
        }

        item.Criterion = request.Dto.Criterion.Trim();
        item.Result = request.Dto.Result.Trim().ToUpperInvariant();
        item.Notes = request.Dto.Notes?.Trim();
        await _itemRepository.UpdateAsync(item, cancellationToken);

        return Result<InspectionItemDto>.Success(InspectionMappings.ToItemDto(item));
    }
}

public sealed class UpdateInspectionItemCommandValidator
    : AbstractValidator<UpdateInspectionItemCommand>
{
    public UpdateInspectionItemCommandValidator()
    {
        RuleFor(request => request.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");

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
