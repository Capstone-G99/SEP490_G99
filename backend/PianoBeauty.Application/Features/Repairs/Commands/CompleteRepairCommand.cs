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
    private readonly IInstrumentRepository _instrumentRepository;

    public CompleteRepairCommandHandler(IRepairOrderRepository repairOrderRepository, IInstrumentRepository instrumentRepository)
    {
        _repairOrderRepository = repairOrderRepository;
        _instrumentRepository = instrumentRepository;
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

        if (!string.Equals(repairOrder.Status, "PENDING_QA", StringComparison.OrdinalIgnoreCase))
        {
            return Result<RepairOrderDto>.Failure(
                "Chỉ repair order PENDING_QA mới được hoàn tất",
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

        var instrument = await _instrumentRepository.GetByIdAsync(repairOrder.InstrumentId);
        if (instrument != null)
        {
            instrument.Condition = "Repaired";
            if (instrument.Status != "Reserved")
            {
                instrument.Status = "Available";
            }
            instrument.UpdatedAt = DateTime.UtcNow;
            await _instrumentRepository.UpdateAsync(instrument, cancellationToken);
        }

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
            .MaximumLength(65535).WithMessage("Ghi chú không được vượt quá 65535 ký tự");
    }
}
