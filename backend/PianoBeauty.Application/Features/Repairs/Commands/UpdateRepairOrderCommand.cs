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
    private readonly IRepairPartRepository _repairPartRepository;
    private readonly ISparePartRepository _sparePartRepository;
    private readonly IInstrumentRepository _instrumentRepository;

    public UpdateRepairOrderCommandHandler(
        IRepairOrderRepository repairOrderRepository,
        IUserRepository userRepository,
        IRepairPartRepository repairPartRepository,
        ISparePartRepository sparePartRepository,
        IInstrumentRepository instrumentRepository)
    {
        _repairOrderRepository = repairOrderRepository;
        _userRepository = userRepository;
        _repairPartRepository = repairPartRepository;
        _sparePartRepository = sparePartRepository;
        _instrumentRepository = instrumentRepository;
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
            return Result<RepairOrderDto>.Failure("KhA'ng tAm thy repair order", 404);
        }

        var technician = await _userRepository.GetByIdAsync(
            request.Dto.TechnicianId,
            cancellationToken);
        if (technician is null || !technician.IsActive)
        {
            return Result<RepairOrderDto>.Failure(
                "KhA'ng tAm thy technician",
                404);
        }

        var nextStatus = request.Dto.Status.Trim().ToUpperInvariant();
        if (nextStatus == "COMPLETED")
        {
            return Result<RepairOrderDto>.Failure(
                "HAy dA1ng POST /api/v1/repair-orders/{id}/complete  hoAn tt repair",
                409);
        }

        if (!RepairRules.CanTransition(repairOrder.Status, nextStatus))
        {
            return Result<RepairOrderDto>.Failure(
                $"KhA'ng th chuyn repair order t {repairOrder.Status} sang {nextStatus}",
                409);
        }

        // Handle Stock deduction if transitioning to IN_PROGRESS
        if (nextStatus == "IN_PROGRESS" && (repairOrder.Status == "APPROVED" || repairOrder.Status == "PENDING_REVIEW"))
        {
            var parts = await _repairPartRepository.GetAllAsync(repairOrderId: repairOrder.RepairOrderId, cancellationToken: cancellationToken);
            foreach (var part in parts)
            {
                if (part.SparePartId.HasValue)
                {
                    int qtyToDeduct = (int)Math.Ceiling(part.Quantity);
                    bool ok = await _sparePartRepository.AdjustStockAsync(part.SparePartId.Value, -qtyToDeduct, cancellationToken);
                    if (!ok)
                    {
                        return Result<RepairOrderDto>.Failure($"Không đủ tồn kho cho linh kiện {part.PartName} (Cần: {qtyToDeduct})", 400);
                    }
                }
            }
        }
        
        // Handle Stock return if transitioning from APPROVED/IN_PROGRESS to CANCELLED/REJECTED
        if ((nextStatus == "CANCELLED" || nextStatus == "REJECTED") && (repairOrder.Status == "APPROVED" || repairOrder.Status == "IN_PROGRESS" || repairOrder.Status == "PENDING_QA"))
        {
            var parts = await _repairPartRepository.GetAllAsync(repairOrderId: repairOrder.RepairOrderId, cancellationToken: cancellationToken);
            foreach (var part in parts)
            {
                if (part.SparePartId.HasValue)
                {
                    int qtyToReturn = (int)Math.Ceiling(part.Quantity);
                    await _sparePartRepository.AdjustStockAsync(part.SparePartId.Value, qtyToReturn, cancellationToken);
                }
            }
        }

        var startDate = request.Dto.StartDate ?? repairOrder.StartDate;
        var completionDate = request.Dto.CompletionDate ?? repairOrder.CompletionDate;

        if (nextStatus == "IN_PROGRESS" && !startDate.HasValue)
        {
            startDate = DateTime.UtcNow;
        }

        repairOrder.TechnicianId = request.Dto.TechnicianId;
        repairOrder.Status = nextStatus;
        repairOrder.StartDate = startDate;
        repairOrder.CompletionDate = completionDate; // Used as Deadline if APPROVED
        repairOrder.Notes = request.Dto.Notes?.Trim();

        await _repairOrderRepository.UpdateAsync(repairOrder, cancellationToken);

        // Cập nhật trạng thái nhạc cụ:
        var instrument = await _instrumentRepository.GetByIdAsync(repairOrder.InstrumentId);
        if (instrument != null)
        {
            if (nextStatus == "CANCELLED" || nextStatus == "REJECTED")
            {
                // Nếu đơn sửa chữa bị hủy hoặc từ chối, đàn cũ chuyển về Chờ sửa chữa
                if (string.Equals(instrument.Condition, "Used", StringComparison.OrdinalIgnoreCase))
                {
                    instrument.Status = "Out-for-repair";
                }
                else
                {
                    instrument.Status = "Available";
                }
            }
            else
            {
                // Đơn sửa chữa vẫn chưa kết thúc: trạng thái nhạc cụ là Đang sửa chữa (Under-repair)
                instrument.Status = "Under-repair";
            }
            instrument.UpdatedAt = DateTime.UtcNow;
            await _instrumentRepository.UpdateAsync(instrument, cancellationToken);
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
            .GreaterThan(0).WithMessage("ID khA'ng hp l");

        RuleFor(request => request.Dto.TechnicianId)
            .GreaterThan(0).WithMessage("Technician khA'ng hp l");

        RuleFor(request => request.Dto.Status)
            .Must(RepairRules.IsValidStatus)
            .WithMessage("Status khA'ng hp l");

        RuleFor(request => request.Dto.Notes)
            .MaximumLength(65535).WithMessage("Ghi chú không được vượt quá 65535 ký tự");
    }
}
