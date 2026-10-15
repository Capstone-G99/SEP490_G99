using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Repairs.Commands;

public sealed record CreateRepairOrderCommand(CreateRepairOrderDto Dto)
    : IRequest<Result<RepairOrderDto>>;

public sealed class CreateRepairOrderCommandHandler
    : IRequestHandler<CreateRepairOrderCommand, Result<RepairOrderDto>>
{
    private readonly IRepairOrderRepository _repairOrderRepository;
    private readonly IInstrumentRepository _instrumentRepository;
    private readonly IUserRepository _userRepository;

    public CreateRepairOrderCommandHandler(
        IRepairOrderRepository repairOrderRepository,
        IInstrumentRepository instrumentRepository,
        IUserRepository userRepository)
    {
        _repairOrderRepository = repairOrderRepository;
        _instrumentRepository = instrumentRepository;
        _userRepository = userRepository;
    }

    public async Task<Result<RepairOrderDto>> Handle(
        CreateRepairOrderCommand request,
        CancellationToken cancellationToken)
    {
        var instrument = await _instrumentRepository.GetByIdAsync(request.Dto.InstrumentId);
        if (instrument is null)
        {
            return Result<RepairOrderDto>.Failure("Không tìm thấy instrument", 404);
        }

        // Removed restriction on USED instruments as requested
        // if (!RepairRules.IsUsedInstrument(instrument))

        if (instrument.Status.Equals("SOLD", StringComparison.OrdinalIgnoreCase)
            || instrument.Status.Equals("SCRAPPED", StringComparison.OrdinalIgnoreCase)
            || instrument.Status is "Lost" or "Reserved" or "PendingDisposal" or "PendingInspection"
            || PianoBeauty.Domain.InventoryLifecycle.NormalizeCondition(instrument.Condition) == "Unrepairable")
        {
            return Result<RepairOrderDto>.Failure(
                "Không thể tạo repair order cho instrument đã bán hoặc thanh lý",
                409);
        }

        var technician = await _userRepository.GetByIdAsync(
            request.Dto.TechnicianId,
            cancellationToken);
        if (technician is null || !technician.IsActive || technician.Role?.RoleCode != "REPAIR_TECHNICIAN")
        {
            return Result<RepairOrderDto>.Failure(
                "Không tìm thấy technician đang hoạt động",
                404);
        }

        var repairOrder = await _repairOrderRepository.AddAsync(new RepairOrder
        {
            InstrumentId = request.Dto.InstrumentId,
            TechnicianId = request.Dto.TechnicianId,
            Status = "PENDING",
            Notes = request.Dto.Notes?.Trim()
        }, cancellationToken);

        // Khi đơn sửa chữa được tạo (chưa kết thúc), trạng thái của nhạc cụ chuyển sang Đang sửa chữa (Under-repair)
        instrument.Status = "Out-for-repair";
        instrument.UpdatedAt = DateTime.UtcNow;
        await _instrumentRepository.UpdateAsync(instrument, cancellationToken);

        var created = await _repairOrderRepository.GetByIdAsync(
            repairOrder.RepairOrderId,
            cancellationToken);

        return Result<RepairOrderDto>.Success(
            RepairMappings.ToOrderDto(created!),
            201);
    }
}

public sealed class CreateRepairOrderCommandValidator
    : AbstractValidator<CreateRepairOrderCommand>
{
    public CreateRepairOrderCommandValidator()
    {
        RuleFor(request => request.Dto.InstrumentId)
            .GreaterThan(0).WithMessage("Instrument không hợp lệ");

        RuleFor(request => request.Dto.TechnicianId)
            .GreaterThan(0).WithMessage("Technician không hợp lệ");

        RuleFor(request => request.Dto.Notes)
            .MaximumLength(65535).WithMessage("Ghi chú không được vượt quá 65535 ký tự");
    }
}
