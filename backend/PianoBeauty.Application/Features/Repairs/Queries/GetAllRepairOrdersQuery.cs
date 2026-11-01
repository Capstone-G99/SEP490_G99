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

    public GetAllRepairOrdersQueryHandler(
        IRepairOrderRepository repairOrderRepository,
        IOutboundOrderRepository outboundOrderRepository,
        IOrderHandoverRepository orderHandoverRepository)
    {
        _repairOrderRepository = repairOrderRepository;
        _outboundOrderRepository = outboundOrderRepository;
        _orderHandoverRepository = orderHandoverRepository;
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

        var outboundOrders = await _outboundOrderRepository.GetAllAsync(cancellationToken);
        var handovers = await _orderHandoverRepository.GetAllAsync(cancellationToken: cancellationToken);
        var cancelledHandovers = handovers
            .Where(handover => string.Equals(handover.Status, "CANCELLED", StringComparison.OrdinalIgnoreCase))
            .ToList();

        // Cancellation is handled transactionally by CancelOrderHandoverCommand.
        // Do not mutate repair orders from a read query: orders with an existing
        // inspection report must remain active after the handover is cancelled.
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
            sources.TryGetValue(order.RepairOrderId, out var source);
            PianoBeauty.Domain.Entities.OrderHandover? handover = null;
            var isHandoverOrder = source != null
                && handoversByOutboundId.TryGetValue(source.OutboundOrderId, out handover);
            if (!isHandoverOrder)
            {
                handover = handovers.FirstOrDefault(candidate =>
                    candidate.Items.Any(item => item.InstrumentId == order.InstrumentId)
                    && order.CreatedAt >= candidate.CreatedAt.AddMinutes(-5)
                    && order.CreatedAt <= candidate.UpdatedAt.AddMinutes(5));
                isHandoverOrder = handover != null;
            }
            return RepairMappings.ToOrderDto(order,
                sourceOutboundOrderId: isHandoverOrder ? source?.OutboundOrderId ?? handover!.OutboundOrderId : null,
                sourceOutboundOrderCode: isHandoverOrder ? source?.OrderCode ?? handover!.OutboundOrder?.OrderCode : null,
                sourceHandoverCode: isHandoverOrder ? handover!.HandoverCode : null);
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
