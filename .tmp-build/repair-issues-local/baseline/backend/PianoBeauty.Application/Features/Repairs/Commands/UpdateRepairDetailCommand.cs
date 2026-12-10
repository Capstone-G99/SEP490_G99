using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.DTOs;

namespace PianoBeauty.Application.Features.Repairs.Commands;

public sealed record UpdateRepairDetailCommand(long Id, UpdateRepairDetailDto Dto)
    : IRequest<Result<RepairDetailDto>>;

public sealed class UpdateRepairDetailCommandHandler
    : IRequestHandler<UpdateRepairDetailCommand, Result<RepairDetailDto>>
{
    private readonly IRepairOrderRepository _repairOrderRepository;
    private readonly IRepairDetailRepository _repairDetailRepository;

    public UpdateRepairDetailCommandHandler(
        IRepairOrderRepository repairOrderRepository,
        IRepairDetailRepository repairDetailRepository)
    {
        _repairOrderRepository = repairOrderRepository;
        _repairDetailRepository = repairDetailRepository;
    }

    public async Task<Result<RepairDetailDto>> Handle(
        UpdateRepairDetailCommand request,
        CancellationToken cancellationToken)
    {
        var detail = await _repairDetailRepository.GetByIdAsync(
            request.Id,
            cancellationToken);
        if (detail is null)
        {
            return Result<RepairDetailDto>.Failure("Không tìm thấy repair detail", 404);
        }

        var repairOrder = await _repairOrderRepository.GetByIdAsync(
            detail.RepairOrderId,
            cancellationToken);
        if (repairOrder is null)
        {
            return Result<RepairDetailDto>.Failure("Không tìm thấy repair order", 404);
        }

        if (repairOrder.Status is "COMPLETED" or "UNREPAIRABLE" or "CANCELLED")
        {
            return Result<RepairDetailDto>.Failure(
                "Không thể cập nhật repair detail của repair order đã kết thúc",
                409);
        }

        var nextStatus = request.Dto.Status.Trim().ToUpperInvariant();
        if (!RepairRules.CanTransition(detail.Status, nextStatus))
        {
            return Result<RepairDetailDto>.Failure(
                $"Không thể chuyển repair detail từ {detail.Status} sang {nextStatus}",
                409);
        }

        detail.RepairType = request.Dto.RepairType?.Trim();
        detail.Description = request.Dto.Description.Trim();
        detail.Status = nextStatus;
        detail.Notes = request.Dto.Notes?.Trim();

        await _repairDetailRepository.UpdateAsync(detail, cancellationToken);
        return Result<RepairDetailDto>.Success(RepairMappings.ToDetailDto(detail));
    }
}

public sealed class UpdateRepairDetailCommandValidator
    : AbstractValidator<UpdateRepairDetailCommand>
{
    public UpdateRepairDetailCommandValidator()
    {
        RuleFor(request => request.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");

        RuleFor(request => request.Dto.RepairType)
            .MaximumLength(100).WithMessage("Loại repair không được vượt quá 100 ký tự");

        RuleFor(request => request.Dto.Description)
            .NotEmpty().WithMessage("Mô tả repair không được để trống")
            .MaximumLength(4000).WithMessage("Mô tả repair không được vượt quá 4000 ký tự");

        RuleFor(request => request.Dto.Status)
            .Must(RepairRules.IsValidStatus)
            .WithMessage("Status chỉ nhận PENDING, IN_PROGRESS, COMPLETED hoặc CANCELLED");

        RuleFor(request => request.Dto.Notes)
            .MaximumLength(1000).WithMessage("Ghi chú không được vượt quá 1000 ký tự");
    }
}
