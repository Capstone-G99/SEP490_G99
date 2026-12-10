using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.DTOs;

namespace PianoBeauty.Application.Features.Repairs.Commands;

public sealed record UpdateRepairPartCommand(long Id, UpdateRepairPartDto Dto)
    : IRequest<Result<RepairPartDto>>;

public sealed class UpdateRepairPartCommandHandler
    : IRequestHandler<UpdateRepairPartCommand, Result<RepairPartDto>>
{
    private readonly IRepairPartRepository _repairPartRepository;
    public UpdateRepairPartCommandHandler(
        IRepairPartRepository repairPartRepository)
    {
        _repairPartRepository = repairPartRepository;
    }

    public async Task<Result<RepairPartDto>> Handle(
        UpdateRepairPartCommand request,
        CancellationToken cancellationToken)
    {
        var part = await _repairPartRepository.GetByIdAsync(
            request.Id,
            cancellationToken);
        if (part is null)
        {
            return Result<RepairPartDto>.Failure("Không tìm thấy repair part", 404);
        }

        var repairOrder = part.RepairDetail?.RepairOrder;
        if (repairOrder is null)
        {
            return Result<RepairPartDto>.Failure("Không tìm thấy repair order", 404);
        }

        if (repairOrder.Status is "COMPLETED" or "UNREPAIRABLE" or "CANCELLED" or "IN_PROGRESS" or "PENDING_QA")
        {
            return Result<RepairPartDto>.Failure(
                "Không thể cập nhật repair part khi đơn đang sửa chữa hoặc đã kết thúc",
                409);
        }

        if (repairOrder.Status == "APPROVED" && repairOrder.IsMaterialsIssued)
        {
            return Result<RepairPartDto>.Failure(
                "Không thể cập nhật repair part cho đơn đã bàn giao linh kiện",
                409);
        }

        part.PartName = request.Dto.PartName.Trim();
        part.Quantity = request.Dto.Quantity;
        part.UnitCost = request.Dto.UnitCost;
        part.TotalCost = RepairRules.CalculateRepairPartTotal(
            request.Dto.Quantity,
            request.Dto.UnitCost);
        part.Notes = request.Dto.Notes?.Trim();

        await _repairPartRepository.UpdateAndRecalculateAsync(
            part,
            cancellationToken);

        return Result<RepairPartDto>.Success(RepairMappings.ToPartDto(part));
    }
}

public sealed class UpdateRepairPartCommandValidator
    : AbstractValidator<UpdateRepairPartCommand>
{
    public UpdateRepairPartCommandValidator()
    {
        RuleFor(request => request.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");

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
