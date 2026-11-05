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
    private readonly IRepairDetailRepository _repairDetailRepository;
    private readonly IOutboundOrderRepository _outboundOrderRepository;
    private readonly IOrderHandoverRepository _orderHandoverRepository;

    public CompleteRepairCommandHandler(IRepairOrderRepository repairOrderRepository, IInstrumentRepository instrumentRepository,
        IRepairDetailRepository repairDetailRepository, IOutboundOrderRepository outboundOrderRepository,
        IOrderHandoverRepository orderHandoverRepository)
    {
        _repairOrderRepository = repairOrderRepository;
        _instrumentRepository = instrumentRepository;
        _repairDetailRepository = repairDetailRepository;
        _outboundOrderRepository = outboundOrderRepository;
        _orderHandoverRepository = orderHandoverRepository;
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

        var details = (await _repairDetailRepository.GetAllAsync(
            repairOrderId: request.Id,
            cancellationToken: cancellationToken)).ToList();
        var latestDetail = details.OrderByDescending(detail => detail.RepairDetailId).FirstOrDefault();
        var completesWithoutRepair = string.Equals(repairOrder.Status, "PENDING_REVIEW", StringComparison.OrdinalIgnoreCase)
            && string.Equals(latestDetail?.RepairType, "INSPECTION_PASS", StringComparison.OrdinalIgnoreCase);

        if (!string.Equals(repairOrder.Status, "PENDING_QA", StringComparison.OrdinalIgnoreCase)
            && !completesWithoutRepair)
        {
            return Result<RepairOrderDto>.Failure(
                "Chỉ đơn chờ QC hoặc báo cáo không cần sửa chữa lại đã chờ duyệt mới được hoàn tất",
                409);
        }

        var startDate = repairOrder.StartDate ?? DateTime.UtcNow;
        var completionDate = request.Dto.CompletionDate ?? DateTime.UtcNow;
        // A direct inspection pass has no real repair start. Client and server
        // timestamps can differ by milliseconds, so use one logical instant
        // instead of rejecting an otherwise valid no-repair completion.
        if (completesWithoutRepair && completionDate < startDate)
        {
            completionDate = startDate;
        }
        if (completionDate < startDate)
        {
            return Result<RepairOrderDto>.Failure(
                "Completion date không được trước start date",
                400);
        }

        repairOrder.Status = "COMPLETED";
        repairOrder.StartDate = startDate;
        repairOrder.CompletionDate = completionDate;
        var cancellationMarkers = new[] { RepairCancellation.CancelledMarker, RepairCancellation.ContinueMarker }
            .Where(marker => repairOrder.Notes?.Contains(marker, StringComparison.Ordinal) == true)
            .Concat(System.Text.RegularExpressions.Regex.Matches(repairOrder.Notes ?? "", @"\[AFTER_SALES_RETURN:\d+\]").Select(match => match.Value)).ToList();
        repairOrder.Notes = request.Dto.Notes?.Trim() ?? repairOrder.Notes;
        foreach (var marker in cancellationMarkers)
            if (repairOrder.Notes?.Contains(marker, StringComparison.Ordinal) != true)
                repairOrder.Notes = $"{repairOrder.Notes}\n{marker}";

        await _repairOrderRepository.UpdateAndRecalculateCostAsync(
            repairOrder,
            cancellationToken);

        if (latestDetail != null && latestDetail.Status != "COMPLETED")
        {
            latestDetail.Status = "COMPLETED";
            latestDetail.UpdatedAt = DateTime.UtcNow;
            await _repairDetailRepository.UpdateAsync(latestDetail, cancellationToken);
        }

        var instrument = await _instrumentRepository.GetByIdAsync(repairOrder.InstrumentId);
        if (instrument != null)
        {
            instrument.Condition = "Repaired";
            if (repairOrder.Notes?.Contains("[AFTER_SALES_RETURN:", StringComparison.Ordinal) == true)
            {
                instrument.Status = "PendingStorage";
            }
            else if (instrument.Status != "Reserved")
            {
                instrument.Status = "Available";
            }
            instrument.UpdatedAt = DateTime.UtcNow;
            await _instrumentRepository.UpdateAsync(instrument, cancellationToken);
        }

        // Đơn xuất có đàn cần kiểm định/sửa chữa phải giữ ở Assigned trong khi
        // KTV xử lý. Chỉ mở bước Picking cho nhân viên kho sau khi toàn bộ đàn
        // có RepairOrder trong cùng đơn đã hoàn tất.
        var linkedSummary = (await _outboundOrderRepository.GetAllAsync(cancellationToken))
            .FirstOrDefault(order => order.Items.Any(item => item.RepairOrderId == repairOrder.RepairOrderId));
        if (linkedSummary != null && linkedSummary.Status is "Assigned" or "Picking")
        {
            var outbound = await _outboundOrderRepository.GetByIdAsync(linkedSummary.OutboundOrderId, cancellationToken);
            var handover = await _orderHandoverRepository.GetByOutboundOrderIdAsync(linkedSummary.OutboundOrderId, cancellationToken);
            if (outbound != null && handover != null)
            {
                var activeInstrumentItems = outbound.Items.Where(item => !item.ReplacedByItemId.HasValue
                    && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true).ToList();
                // Hoàn tất sửa chữa chỉ xác nhận tình trạng kỹ thuật của đàn. Đây không phải
                // kết quả nhặt/kiểm hàng của kho, vì vậy luôn để nhân viên kho tự xác nhận lại.
                var completedRepairItem = activeInstrumentItems.FirstOrDefault(item =>
                    item.RepairOrderId == repairOrder.RepairOrderId);
                if (completedRepairItem != null)
                {
                    completedRepairItem.Status = null;
                }
                var repairItems = activeInstrumentItems.Where(item => item.RepairOrderId.HasValue).ToList();
                var allRepairsComplete = true;
                foreach (var repairItem in repairItems)
                {
                    var linkedRepair = await _repairOrderRepository.GetByIdAsync(
                        repairItem.RepairOrderId!.Value, cancellationToken);
                    if (linkedRepair?.Status is not ("COMPLETED" or "UNREPAIRABLE"))
                    {
                        allRepairsComplete = false;
                        break;
                    }
                }

                if (allRepairsComplete)
                {
                    var now = DateTime.UtcNow;
                    outbound.Status = "Picking";
                    outbound.UpdatedAt = now;
                    outbound.Revision++;
                    handover.Status = "PICKING";
                    handover.UpdatedAt = now;
                    await _outboundOrderRepository.UpdateAsync(outbound, cancellationToken);
                    await _orderHandoverRepository.UpdateAsync(handover, cancellationToken);
                }
            }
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
