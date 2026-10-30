using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.Inventory.Queries;

public record GetOutboundOrdersQuery : IRequest<Result<IReadOnlyList<OutboundOrderSummaryDto>>>;
public record GetOutboundOrderByIdQuery(long Id) : IRequest<Result<OutboundOrderDetailDto>>;

public sealed class GetOutboundOrdersQueryHandler
    : IRequestHandler<GetOutboundOrdersQuery, Result<IReadOnlyList<OutboundOrderSummaryDto>>>
{
    private readonly IOutboundOrderRepository _repository;
    public GetOutboundOrdersQueryHandler(IOutboundOrderRepository repository) => _repository = repository;

    public async Task<Result<IReadOnlyList<OutboundOrderSummaryDto>>> Handle(GetOutboundOrdersQuery request, CancellationToken cancellationToken)
    {
        var orders = await _repository.GetAllAsync(cancellationToken);
        return Result<IReadOnlyList<OutboundOrderSummaryDto>>.Success(orders.Select(Map).ToArray());
    }

    internal static OutboundOrderSummaryDto Map(PianoBeauty.Domain.Entities.OutboundOrder order) => new()
    {
        OutboundOrderId = order.OutboundOrderId,
        DispatchOrderId = order.DispatchOrder?.DispatchOrderId,
        OrderCode = order.OrderCode,
        OutboundDate = order.OutboundDate,
        SalesChannel = order.SalesChannel,
        IsLiquidation = order.IsLiquidation,
        Status = order.Status,
        Remarks = order.Remarks,
        ItemCount = order.Items.Count,
        InstrumentIds = order.Items.Where(i => !i.ReplacedByItemId.HasValue).Select(i => i.InstrumentId).ToList(),
        CreatedAt = order.CreatedAt,
        UpdatedAt = order.UpdatedAt,
        AssignedTo = order.AssignedTo,
        AssignedStaffName = order.AssignedStaff?.FullName ?? order.AssignedStaff?.Username
    };
}

public sealed class GetOutboundOrderByIdQueryHandler
    : IRequestHandler<GetOutboundOrderByIdQuery, Result<OutboundOrderDetailDto>>
{
    private readonly IOutboundOrderRepository _repository;
    private readonly IRepairOrderRepository _repairOrderRepository;
    private readonly IRepairPartRepository? _repairPartRepository;

    public GetOutboundOrderByIdQueryHandler(
        IOutboundOrderRepository repository,
        IRepairOrderRepository repairOrderRepository,
        IRepairPartRepository? repairPartRepository = null)
    {
        _repository = repository;
        _repairOrderRepository = repairOrderRepository;
        _repairPartRepository = repairPartRepository;
    }

    public async Task<Result<OutboundOrderDetailDto>> Handle(GetOutboundOrderByIdQuery request, CancellationToken cancellationToken)
    {
        var order = await _repository.GetByIdAsync(request.Id, cancellationToken);
        if (order is null) return Result<OutboundOrderDetailDto>.Failure("Không tìm thấy đơn xuất kho", 404);

        var instrumentIds = order.Items.Select(x => x.InstrumentId).Distinct().ToList();
        var repairOrders = await _repairOrderRepository.GetByInstrumentIdsAsync(instrumentIds, cancellationToken);
        var repairOrderIds = repairOrders.Select(x => x.RepairOrderId).ToHashSet();
        var repairParts = new List<RepairPart>();
        if (_repairPartRepository != null)
            foreach (var repairOrderId in repairOrderIds)
                repairParts.AddRange(await _repairPartRepository.GetAllAsync(repairOrderId: repairOrderId, cancellationToken: cancellationToken));

        var allDtos = order.Items.Select(item =>
        {
            RepairOrder? ro = null;
            if (item.RepairOrderId.HasValue)
            {
                ro = repairOrders.FirstOrDefault(r => r.RepairOrderId == item.RepairOrderId.Value);
            }
            if (ro == null)
            {
                ro = repairOrders.FirstOrDefault(r => r.InstrumentId == item.InstrumentId && (r.Notes != null && r.Notes.Contains(order.OrderCode)));
            }
            if (ro == null)
            {
                var cond = InventoryLifecycle.NormalizeCondition(item.Instrument?.Condition);
                if (cond == "Used")
                {
                    ro = repairOrders.FirstOrDefault(r => r.InstrumentId == item.InstrumentId);
                }
            }

            var effectiveStatus = item.Status;
            if (ro != null)
            {
                if (string.Equals(ro.Status, "COMPLETED", StringComparison.OrdinalIgnoreCase))
                {
                    if (string.IsNullOrEmpty(effectiveStatus) || effectiveStatus.StartsWith("repair_", StringComparison.OrdinalIgnoreCase))
                    {
                        effectiveStatus = "pass";
                    }
                }
                else if (!string.Equals(effectiveStatus, "pass", StringComparison.OrdinalIgnoreCase)
                    && !string.Equals(effectiveStatus, "unrepairable", StringComparison.OrdinalIgnoreCase)
                    && !InventoryLifecycle.IsLostReport(effectiveStatus) && !InventoryLifecycle.IsDamageReport(effectiveStatus))
                {
                    effectiveStatus = $"repair_{ro.Status.ToLowerInvariant()}";
                }
            }

            return new OutboundOrderItemDto
            {
                OutboundOrderItemId = item.OutboundOrderItemId,
                InstrumentId = item.InstrumentId,
                SalePrice = item.SalePrice,
                CostPrice = item.CostPrice,
                WasIssued = item.WasIssued,
                InventoryNumber = item.Instrument?.InventoryNumber ?? "",
                SerialNumber = item.Instrument?.SerialNumber,
                ModelName = item.Instrument?.Model?.ModelName,
                MakerName = item.Instrument?.Model?.Brand?.BrandName,
                Condition = item.Instrument?.Condition,
                InstrumentStatus = item.Instrument?.Status,
                FromLocationId = item.FromLocationId,
                InventoryTransactionId = item.InventoryTransactionId,
                Status = effectiveStatus,
                Notes = item.Notes,
                ReplacedByItemId = item.ReplacedByItemId,
                RepairOrderId = ro?.RepairOrderId ?? item.RepairOrderId,
                RepairStatus = ro?.Status,
                RepairTechnicianName = ro?.Technician?.FullName ?? ro?.Technician?.Username,
                RepairReportHasParts = ro != null && repairParts.Any(p => p.RepairDetail?.RepairOrderId == ro.RepairOrderId)
            };
        }).ToList();

        var dtoMap = allDtos.ToDictionary(x => x.OutboundOrderItemId);
        foreach (var dto in allDtos)
        {
            if (dto.ReplacedByItemId.HasValue && dtoMap.TryGetValue(dto.ReplacedByItemId.Value, out var parent))
            {
                parent.ReplacementHistory.Add(dto);
            }
        }

        var activeDtos = allDtos.Where(x => x.ReplacedByItemId == null).ToList();

        return Result<OutboundOrderDetailDto>.Success(new OutboundOrderDetailDto
        {
            OutboundOrderId = order.OutboundOrderId,
            DispatchOrderId = order.DispatchOrder?.DispatchOrderId,
            OrderCode = order.OrderCode,
            OutboundDate = order.OutboundDate,
            SalesChannel = order.SalesChannel,
        IsLiquidation = order.IsLiquidation,
        Status = order.Status,
            Remarks = order.Remarks,
            ItemCount = activeDtos.Count > 0 ? activeDtos.Count : order.Items.Count,
            CreatedBy = order.CreatedBy,
            CreatedAt = order.CreatedAt,
            UpdatedAt = order.UpdatedAt,
            AssignedTo = order.AssignedTo,
            AssignedStaffName = order.AssignedStaff?.FullName ?? order.AssignedStaff?.Username,
            Items = activeDtos.ToArray(),
            AllItems = allDtos.ToArray()
        });
    }
}
