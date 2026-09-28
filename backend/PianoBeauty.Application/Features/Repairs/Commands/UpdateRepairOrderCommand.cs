using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.DTOs;

namespace PianoBeauty.Application.Features.Repairs.Commands;

public sealed record UpdateRepairOrderCommand(long Id, UpdateRepairOrderDto Dto)
    : IRequest<Result<RepairOrderDto>>;

public sealed class UpdateRepairOrderCommandHandler
    : IRequestHandler<UpdateRepairOrderCommand, Result<RepairOrderDto>>
{
    private readonly IRepairOrderRepository _repairOrderRepository;
    private readonly IUserRepository _userRepository;

    public UpdateRepairOrderCommandHandler(
        IRepairOrderRepository repairOrderRepository,
        IUserRepository userRepository)
    {
        _repairOrderRepository = repairOrderRepository;
        _userRepository = userRepository;
    }

    public async Task<Result<RepairOrderDto>> Handle(
        UpdateRepairOrderCommand request,
        CancellationToken cancellationToken)
    {
        var repairOrder = await _repairOrderRepository.GetByIdAsync(
            request.Id,
            cancellationToken);
        if (repairOrder is null)
        {
            return Result<RepairOrderDto>.Failure("Không tìm thấy repair order", 404);
        }

        var technician = await _userRepository.GetByIdAsync(
            request.Dto.TechnicianId,
            cancellationToken);
        if (technician is null || !technician.IsActive)
        {
            return Result<RepairOrderDto>.Failure(
                "Không tìm thấy technician đang hoạt động",
                404);
        }

        var nextStatus = request.Dto.Status.Trim().ToUpperInvariant();
        if (!RepairRules.CanTransition(repairOrder.Status, nextStatus))
        {
            return Result<RepairOrderDto>.Failure(
                $"Không thể chuyển repair order từ {repairOrder.Status} sang {nextStatus}",
                409);
        }

        if (nextStatus != "COMPLETED" && request.Dto.CompletionDate.HasValue)
        {
            return Result<RepairOrderDto>.Failure(
                "Chỉ repair order COMPLETED mới được có completion date",
                400);
        }

        var startDate = request.Dto.StartDate ?? repairOrder.StartDate;
        var completionDate = request.Dto.CompletionDate ?? repairOrder.CompletionDate;

        if (nextStatus == "IN_PROGRESS" && !startDate.HasValue)
        {
            startDate = DateTime.UtcNow;
        }

        if (nextStatus == "COMPLETED")
        {
            startDate ??= DateTime.UtcNow;
            completionDate ??= DateTime.UtcNow;

            if (completionDate < startDate)
            {
                return Result<RepairOrderDto>.Failure(
                    "Completion date không được trước start date",
                    400);
            }
        }

        repairOrder.TechnicianId = request.Dto.TechnicianId;
        repairOrder.Status = nextStatus;
        repairOrder.StartDate = startDate;
        repairOrder.CompletionDate = completionDate;
        repairOrder.Notes = request.Dto.Notes?.Trim();

        if (nextStatus == "COMPLETED")
        {
            await _repairOrderRepository.UpdateAndRecalculateCostAsync(
                repairOrder,
                cancellationToken);
        }
        else
        {
            await _repairOrderRepository.UpdateAsync(repairOrder, cancellationToken);
        }
        var updated = await _repairOrderRepository.GetByIdAsync(
            request.Id,
            cancellationToken);

        return Result<RepairOrderDto>.Success(RepairMappings.ToOrderDto(updated!));
    }
}

public sealed class UpdateRepairOrderCommandValidator
    : AbstractValidator<UpdateRepairOrderCommand>
{
    public UpdateRepairOrderCommandValidator()
    {
        RuleFor(request => request.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");

        RuleFor(request => request.Dto.TechnicianId)
            .GreaterThan(0).WithMessage("Technician không hợp lệ");

        RuleFor(request => request.Dto.Status)
            .Must(RepairRules.IsValidStatus)
            .WithMessage("Status chỉ nhận PENDING, IN_PROGRESS, COMPLETED hoặc CANCELLED");

        RuleFor(request => request.Dto.Notes)
            .MaximumLength(1000).WithMessage("Ghi chú không được vượt quá 1000 ký tự");
    }
}
