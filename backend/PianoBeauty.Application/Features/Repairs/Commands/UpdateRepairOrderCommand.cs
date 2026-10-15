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
    private readonly IRepairDetailRepository _repairDetailRepository;
    private readonly ISparePartRepository _sparePartRepository;
    private readonly IInstrumentRepository _instrumentRepository;

    public UpdateRepairOrderCommandHandler(
        IRepairOrderRepository repairOrderRepository,
        IUserRepository userRepository,
        IRepairPartRepository repairPartRepository,
        IRepairDetailRepository repairDetailRepository,
        ISparePartRepository sparePartRepository,
        IInstrumentRepository instrumentRepository)
    {
        _repairOrderRepository = repairOrderRepository;
        _userRepository = userRepository;
        _repairPartRepository = repairPartRepository;
        _repairDetailRepository = repairDetailRepository;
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
            return Result<RepairOrderDto>.Failure("Không tìm thấy repair order", 404);
        }

        var technician = await _userRepository.GetByIdAsync(
            request.Dto.TechnicianId,
            cancellationToken);
        if (technician is null || !technician.IsActive)
        {
            return Result<RepairOrderDto>.Failure(
                "Không tìm thấy technician",
                404);
        }

        var nextStatus = request.Dto.Status.Trim().ToUpperInvariant();
        if (nextStatus == "COMPLETED")
        {
            return Result<RepairOrderDto>.Failure(
                "Hãy dùng POST /api/v1/repair-orders/{id}/complete để hoàn tất repair",
                409);
        }

        if (!RepairRules.CanTransition(repairOrder.Status, nextStatus))
        {
            return Result<RepairOrderDto>.Failure(
                $"Không thể chuyển repair order từ {repairOrder.Status} sang {nextStatus}",
                409);
        }

        if (nextStatus == "INSPECTING")
        {
            repairOrder.IsMaterialsIssued = false;
        }

        if (nextStatus == "APPROVED")
        {
            var details = (await _repairDetailRepository.GetAllAsync(repairOrderId: request.Id, cancellationToken: cancellationToken)).ToList();
            var activeDetail = details.Where(d => d.Status is "PENDING" or "INSPECTING").OrderByDescending(d => d.RepairDetailId).FirstOrDefault()
                               ?? details.OrderByDescending(d => d.RepairDetailId).FirstOrDefault();

            if (activeDetail != null)
            {
                var parts = await _repairPartRepository.GetAllAsync(repairDetailId: activeDetail.RepairDetailId, cancellationToken: cancellationToken);
                foreach (var group in parts.Where(p => p.SparePartId.HasValue).GroupBy(p => p.SparePartId!.Value))
                {
                    var sp = await _sparePartRepository.GetByIdAsync(group.Key, cancellationToken);
                    if (sp == null) return Result<RepairOrderDto>.Failure("Linh kiện trong báo cáo không còn tồn tại.", 400);
                    var required = group.Sum(p => p.Quantity);
                    if (sp.StockQuantity < required)
                    {
                        return Result<RepairOrderDto>.Failure(
                            $"Linh kiện '{sp.PartName}' không đủ tồn kho (cần {required}, hiện có {sp.StockQuantity}). Không thể duyệt đơn.",
                            400);
                    }
                }

                if (activeDetail.Status != "APPROVED")
                {
                    activeDetail.Status = "APPROVED";
                    await _repairDetailRepository.UpdateAsync(activeDetail, cancellationToken);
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
