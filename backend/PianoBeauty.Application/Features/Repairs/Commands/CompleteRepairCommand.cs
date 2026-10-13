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
            return Result<RepairOrderDto>.Failure("KhA'ng tAm thy repair order", 404);
        }

        if (!string.Equals(repairOrder.Status, "PENDING_QA", StringComparison.OrdinalIgnoreCase))
        {
            return Result<RepairOrderDto>.Failure(
                "Ch repair order PENDING_QA mi c hoAn tt",
                409);
        }

        var startDate = repairOrder.StartDate ?? DateTime.UtcNow;
        var completionDate = request.Dto.CompletionDate ?? DateTime.UtcNow;
        if (completionDate < startDate)
        {
            return Result<RepairOrderDto>.Failure(
                "Completion date khA'ng c trc start date",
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
            // Đàn cũ sau khi đơn sửa chữa thành công Phân loại vẫn là đàn cũ (Condition = Used)
            // và Trạng thái chuyển sang Đã sửa chữa (Status = Repaired)
            if (!string.Equals(instrument.Condition, "New", StringComparison.OrdinalIgnoreCase))
            {
                instrument.Condition = "Used";
            }
            instrument.Status = "Repaired";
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
            .GreaterThan(0).WithMessage("ID khA'ng hp l");

        RuleFor(request => request.Dto.Notes)
            .MaximumLength(1000).WithMessage("Ghi chA khA'ng c vt quA 1000 kA t");
    }
}
