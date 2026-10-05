using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.DTOs;

namespace PianoBeauty.Application.Features.Repairs.Commands;

public sealed record CompleteRepairCommand(long Id, CompleteRepairDto Dto)
    : IRequest<Result<RepairOrderDto>>;

public sealed class CompleteRepairCommandHandler
    : IRequestHandler<CompleteRepairCommand, Result<RepairOrderDto>>
{
    private readonly IRepairOrderRepository _repairOrderRepository;

    public CompleteRepairCommandHandler(IRepairOrderRepository repairOrderRepository)
    {
        _repairOrderRepository = repairOrderRepository;
    }

    public async Task<Result<RepairOrderDto>> Handle(
        CompleteRepairCommand request,
        CancellationToken cancellationToken)
    {
        var repairOrder = await _repairOrderRepository.GetByIdAsync(
            request.Id,
            cancellationToken);
        if (repairOrder is null)
        {
            return Result<RepairOrderDto>.Failure("Không tìm thấy repair order", 404);
        }

        if (!string.Equals(repairOrder.Status, "IN_PROGRESS", StringComparison.OrdinalIgnoreCase))
        {
            return Result<RepairOrderDto>.Failure(
                "Chỉ repair order IN_PROGRESS mới được hoàn tất",
                409);
        }

        var startDate = repairOrder.StartDate ?? DateTime.UtcNow;
        var completionDate = request.Dto.CompletionDate ?? DateTime.UtcNow;
        if (completionDate < startDate)
        {
            return Result<RepairOrderDto>.Failure(
                "Completion date không được trước start date",
                400);
        }

        repairOrder.Status = "COMPLETED";
        repairOrder.StartDate = startDate;
        repairOrder.CompletionDate = completionDate;
        repairOrder.Notes = request.Dto.Notes?.Trim() ?? repairOrder.Notes;

        await _repairOrderRepository.UpdateAndRecalculateCostAsync(
            repairOrder,
            cancellationToken);

        var completed = await _repairOrderRepository.GetByIdAsync(
            request.Id,
            cancellationToken);

        return Result<RepairOrderDto>.Success(
            RepairMappings.ToOrderDto(completed!));
    }
}

public sealed class CompleteRepairCommandValidator
    : AbstractValidator<CompleteRepairCommand>
{
    public CompleteRepairCommandValidator()
    {
        RuleFor(request => request.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");

        RuleFor(request => request.Dto.Notes)
            .MaximumLength(1000).WithMessage("Ghi chú không được vượt quá 1000 ký tự");
    }
}
