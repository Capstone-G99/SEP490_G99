using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Repairs.Commands;

public sealed record CreateRepairPartCommand(CreateRepairPartDto Dto)
    : IRequest<Result<RepairPartDto>>;

public sealed class CreateRepairPartCommandHandler
    : IRequestHandler<CreateRepairPartCommand, Result<RepairPartDto>>
{
    private readonly IRepairDetailRepository _repairDetailRepository;
    private readonly IRepairOrderRepository _repairOrderRepository;
    private readonly IRepairPartRepository _repairPartRepository;

    public CreateRepairPartCommandHandler(
        IRepairDetailRepository repairDetailRepository,
        IRepairOrderRepository repairOrderRepository,
        IRepairPartRepository repairPartRepository)
    {
        _repairDetailRepository = repairDetailRepository;
        _repairOrderRepository = repairOrderRepository;
        _repairPartRepository = repairPartRepository;
    }

    public async Task<Result<RepairPartDto>> Handle(
        CreateRepairPartCommand request,
        CancellationToken cancellationToken)
    {
        var detail = await _repairDetailRepository.GetByIdAsync(
            request.Dto.RepairDetailId,
            cancellationToken);
        if (detail is null)
        {
            return Result<RepairPartDto>.Failure("Không tìm thấy repair detail", 404);
        }

        var repairOrder = await _repairOrderRepository.GetByIdAsync(
            detail.RepairOrderId,
            cancellationToken);
        if (repairOrder is null)
        {
            return Result<RepairPartDto>.Failure("Không tìm thấy repair order", 404);
        }

        if (repairOrder.Status is "COMPLETED" or "UNREPAIRABLE" or "CANCELLED" or "IN_PROGRESS" or "PENDING_QA")
        {
            return Result<RepairPartDto>.Failure(
                "Không thể thêm repair part khi đơn đang sửa chữa hoặc đã kết thúc",
                409);
        }

        if (repairOrder.Status == "APPROVED" && repairOrder.IsMaterialsIssued)
        {
            return Result<RepairPartDto>.Failure(
                "Không thể thêm repair part cho đơn đã bàn giao linh kiện",
                409);
        }

        var part = new RepairPart
        {
            RepairDetailId = detail.RepairDetailId,
            SparePartId = request.Dto.SparePartId,
            PartName = request.Dto.PartName.Trim(),
            Quantity = request.Dto.Quantity,
            UnitCost = request.Dto.UnitCost,
            TotalCost = RepairRules.CalculateRepairPartTotal(
                request.Dto.Quantity,
                request.Dto.UnitCost),
            Notes = request.Dto.Notes?.Trim()
        };

        var created = await _repairPartRepository.AddAndRecalculateAsync(
            part,
            cancellationToken);

        return Result<RepairPartDto>.Success(
            RepairMappings.ToPartDto(created),
            201);
    }
}

public sealed class CreateRepairPartCommandValidator
    : AbstractValidator<CreateRepairPartCommand>
{
    public CreateRepairPartCommandValidator()
    {
        RuleFor(request => request.Dto.RepairDetailId)
            .GreaterThan(0).WithMessage("Repair detail không hợp lệ");

        RuleFor(request => request.Dto.PartName)
            .NotEmpty().WithMessage("Tên part không được để trống")
            .MaximumLength(255).WithMessage("Tên part không được vượt quá 255 ký tự");

        RuleFor(request => request.Dto.Quantity)
            .GreaterThan(0).WithMessage("Quantity phải lớn hơn 0")
            .PrecisionScale(18, 3, true)
            .WithMessage("Quantity tối đa 18 chữ số và 3 chữ số thập phân");

        RuleFor(request => request.Dto.UnitCost)
            .GreaterThanOrEqualTo(0).WithMessage("Unit cost không được âm")
            .PrecisionScale(18, 2, true)
            .WithMessage("Unit cost tối đa 18 chữ số và 2 chữ số thập phân");

        RuleFor(request => request.Dto.Notes)
            .MaximumLength(1000).WithMessage("Ghi chú không được vượt quá 1000 ký tự");
    }
}
