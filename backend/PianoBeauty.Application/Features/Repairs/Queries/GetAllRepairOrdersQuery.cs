using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.DTOs;

namespace PianoBeauty.Application.Features.Repairs.Queries;

public sealed record GetAllRepairOrdersQuery(
    long? InstrumentId = null,
    long? TechnicianId = null,
    string? Status = null) : IRequest<Result<IReadOnlyList<RepairOrderDto>>>;

public sealed class GetAllRepairOrdersQueryHandler
    : IRequestHandler<GetAllRepairOrdersQuery, Result<IReadOnlyList<RepairOrderDto>>>
{
    private readonly IRepairOrderRepository _repairOrderRepository;
    private readonly IOutboundOrderRepository _outboundOrderRepository;
    private readonly IOrderHandoverRepository _orderHandoverRepository;
    private readonly IRepairDetailRepository _repairDetailRepository;

    public GetAllRepairOrdersQueryHandler(
        IRepairOrderRepository repairOrderRepository,
        IOutboundOrderRepository outboundOrderRepository,
        IOrderHandoverRepository orderHandoverRepository,
        IRepairDetailRepository repairDetailRepository)
    {
        _repairOrderRepository = repairOrderRepository;
        _outboundOrderRepository = outboundOrderRepository;
        _orderHandoverRepository = orderHandoverRepository;
        _repairDetailRepository = repairDetailRepository;
    }

    public async Task<Result<IReadOnlyList<RepairOrderDto>>> Handle(
        GetAllRepairOrdersQuery request,
        CancellationToken cancellationToken)
    {
        var orders = await _repairOrderRepository.GetAllAsync(
            request.InstrumentId,
            request.TechnicianId,
            string.IsNullOrWhiteSpace(request.Status)
                ? null
                : request.Status.Trim().ToUpperInvariant(),
            cancellationToken);

        var reportTypes = await _repairDetailRepository.GetLatestTypesAsync(
            orders.Where(order => order.Status is "APPROVED" or "PENDING_REVIEW")
                .Select(order => order.RepairOrderId).ToArray(), cancellationToken);
        var outboundOrders = await _outboundOrderRepository.GetAllAsync(cancellationToken);
        var handovers = await _orderHandoverRepository.GetAllAsync(cancellationToken: cancellationToken);
        // Commands apply cancellation using material receipt, and preserve removed
        // outbound rows so cancelled products stay grouped under their source order.
        var handoversByOutboundId = handovers
            .Where(handover => handover.OutboundOrderId.HasValue)
            .ToDictionary(handover => handover.OutboundOrderId!.Value);
        var sources = outboundOrders
            .SelectMany(outbound => outbound.Items
                .Where(item => item.RepairOrderId.HasValue)
                .Select(item => new { RepairOrderId = item.RepairOrderId!.Value, Outbound = outbound }))
            .GroupBy(item => item.RepairOrderId)
            .ToDictionary(group => group.Key, group => group.First().Outbound);

        return Result<IReadOnlyList<RepairOrderDto>>.Success(orders.Select(order =>
        {
            var reportType = reportTypes.GetValueOrDefault(order.RepairOrderId);
            // Returned instruments use workshop repair and a separate storage task.
            // They must not be grouped with preparation for their original sale.
            if (order.Notes?.Contains("[AFTER_SALES_RETURN:", StringComparison.Ordinal) == true)
                return RepairMappings.ToOrderDto(order, latestRepairType: reportType);
            sources.TryGetValue(order.RepairOrderId, out var source);
            PianoBeauty.Domain.Entities.OrderHandover? handover = null;
            var isHandoverOrder = source != null
                && handoversByOutboundId.TryGetValue(source.OutboundOrderId, out handover);
            if (!isHandoverOrder)
            {
                // A removed instrument may no longer have an outbound row in old
                // data. Its recorded source takes precedence over date proximity.
                var recordedSource = System.Text.RegularExpressions.Regex.Match(order.Notes ?? "",
                    @"(?:Tiếp tục kiểm định độc lập sau khi Sale xóa đàn khỏi đơn bàn giao |Sale bỏ sản phẩm khỏi đơn bàn giao )([^\r\n]+)\.");
                handover = recordedSource.Success
                    ? handovers.FirstOrDefault(candidate => candidate.HandoverCode == recordedSource.Groups[1].Value.Trim())
                    : handovers.FirstOrDefault(candidate =>
                    candidate.Items.Any(item => item.InstrumentId == order.InstrumentId)
                    && order.CreatedAt >= candidate.CreatedAt.AddMinutes(-5)
                    && order.CreatedAt <= candidate.UpdatedAt.AddMinutes(5));
                isHandoverOrder = handover != null;
            }
            return RepairMappings.ToOrderDto(order,
                sourceOutboundOrderId: source?.OutboundOrderId ?? handover?.OutboundOrderId,
                sourceOutboundOrderCode: source?.OrderCode ?? handover?.OutboundOrder?.OrderCode,
                sourceHandoverCode: isHandoverOrder ? handover!.HandoverCode : null,
                latestRepairType: reportType);
        }).ToList());
    }
}

public sealed class GetAllRepairOrdersQueryValidator
    : AbstractValidator<GetAllRepairOrdersQuery>
{
    public GetAllRepairOrdersQueryValidator()
    {
        RuleFor(request => request.InstrumentId)
            .GreaterThan(0).When(request => request.InstrumentId.HasValue)
            .WithMessage("Instrument không hợp lệ");

        RuleFor(request => request.TechnicianId)
            .GreaterThan(0).When(request => request.TechnicianId.HasValue)
            .WithMessage("Technician không hợp lệ");

        RuleFor(request => request.Status)
            .Must(RepairRules.IsValidStatus)
            .When(request => !string.IsNullOrWhiteSpace(request.Status))
            .WithMessage("Status không hợp lệ");
    }
}
