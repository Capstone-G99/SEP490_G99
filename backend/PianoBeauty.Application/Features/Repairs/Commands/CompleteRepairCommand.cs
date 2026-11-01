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
        repairOrder.Notes = request.Dto.Notes?.Trim() ?? repairOrder.Notes;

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
            if (instrument.Status != "Reserved")
            {
                instrument.Status = "Available";
            }
            instrument.UpdatedAt = DateTime.UtcNow;
            await _instrumentRepository.UpdateAsync(instrument, cancellationToken);
        }

        // The outbound order may have remained Picking while this piano was
        // waiting for its technician. Re-evaluate the entire order as soon as
        // the last repair inspection is completed.
        var linkedSummary = (await _outboundOrderRepository.GetAllAsync(cancellationToken))
            .FirstOrDefault(order => order.Items.Any(item => item.RepairOrderId == repairOrder.RepairOrderId));
        if (linkedSummary != null && linkedSummary.Status is "Assigned" or "Picking")
        {
            var outbound = await _outboundOrderRepository.GetByIdAsync(linkedSummary.OutboundOrderId, cancellationToken);
            var handover = await _orderHandoverRepository.GetByOutboundOrderIdAsync(linkedSummary.OutboundOrderId, cancellationToken);
            if (outbound != null && handover != null)
            {
                static bool IsFinalResult(string? status) => status?.Trim().ToLowerInvariant()
                    is "pass" or "unrepairable" or "missing" or "lost" or "damaged" or "scratched";
                var activeInstrumentItems = outbound.Items.Where(item => !item.ReplacedByItemId.HasValue
                    && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true).ToList();
                var instrumentsComplete = activeInstrumentItems.All(item => IsFinalResult(item.Status));
                var activeAccessories = handover.Items.Where(item => item.AccessoryId.HasValue
                    && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true).ToList();
                var accessoriesComplete = activeAccessories.All(item =>
                    item.Notes?.StartsWith("[OUTBOUND_PICKING:status=pass;", StringComparison.OrdinalIgnoreCase) == true
                    || item.Notes?.StartsWith("[OUTBOUND_PICKING:status=missing;", StringComparison.OrdinalIgnoreCase) == true);

                if (instrumentsComplete && accessoriesComplete)
                {
                    var now = DateTime.UtcNow;
                    outbound.Status = "Inspected";
                    outbound.UpdatedAt = now;
                    outbound.Revision++;
                    handover.Status = "INSPECTED";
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
