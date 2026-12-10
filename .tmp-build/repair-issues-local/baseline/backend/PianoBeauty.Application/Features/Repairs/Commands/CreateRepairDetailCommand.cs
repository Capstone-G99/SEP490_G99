using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Repairs.Commands;

public sealed record CreateRepairDetailCommand(CreateRepairDetailDto Dto)
    : IRequest<Result<RepairDetailDto>>;

public sealed class CreateRepairDetailCommandHandler
    : IRequestHandler<CreateRepairDetailCommand, Result<RepairDetailDto>>
{
    private readonly IRepairOrderRepository _repairOrderRepository;
    private readonly IRepairDetailRepository _repairDetailRepository;

    public CreateRepairDetailCommandHandler(
        IRepairOrderRepository repairOrderRepository,
        IRepairDetailRepository repairDetailRepository)
    {
        _repairOrderRepository = repairOrderRepository;
        _repairDetailRepository = repairDetailRepository;
    }

    public async Task<Result<RepairDetailDto>> Handle(
        CreateRepairDetailCommand request,
        CancellationToken cancellationToken)
    {
        var repairOrder = await _repairOrderRepository.GetByIdAsync(
            request.Dto.RepairOrderId,
            cancellationToken);
        if (repairOrder is null)
        {
            return Result<RepairDetailDto>.Failure("Không tìm thấy repair order", 404);
        }

        if (repairOrder.Status is "COMPLETED" or "UNREPAIRABLE" or "CANCELLED")
        {
            return Result<RepairDetailDto>.Failure(
                "Không thể thêm repair detail cho repair order đã kết thúc",
                409);
        }

        var repairType = request.Dto.RepairType?.Trim();
        if (repairOrder.HasReworkRequest() && string.Equals(repairType, "Báo cáo không thể sửa chữa", StringComparison.OrdinalIgnoreCase))
        {
            return Result<RepairDetailDto>.Failure(RepairOrder.ReworkUnrepairableMessage, 409);
        }

        var detail = await _repairDetailRepository.AddAsync(new RepairDetail
        {
            RepairOrderId = request.Dto.RepairOrderId,
            RepairType = repairType,
            Description = request.Dto.Description.Trim(),
            Status = "PENDING",
            Notes = request.Dto.Notes?.Trim()
        }, cancellationToken);

        return Result<RepairDetailDto>.Success(
            RepairMappings.ToDetailDto(detail),
            201);
    }
}

public sealed class CreateRepairDetailCommandValidator
    : AbstractValidator<CreateRepairDetailCommand>
{
    public CreateRepairDetailCommandValidator()
    {
        RuleFor(request => request.Dto.RepairOrderId)
            .GreaterThan(0).WithMessage("Repair order không hợp lệ");

        RuleFor(request => request.Dto.RepairType)
            .MaximumLength(100).WithMessage("Loại repair không được vượt quá 100 ký tự");

        RuleFor(request => request.Dto.Description)
            .NotEmpty().WithMessage("Mô tả repair không được để trống")
            .MaximumLength(4000).WithMessage("Mô tả repair không được vượt quá 4000 ký tự");

        RuleFor(request => request.Dto.Notes)
            .MaximumLength(1000).WithMessage("Ghi chú không được vượt quá 1000 ký tự");
    }
}
