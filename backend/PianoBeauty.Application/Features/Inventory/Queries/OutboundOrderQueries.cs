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

    public static string? GetReturnStatus(OutboundOrder order)
    {
        if (order.Status == "Returning") return "Returning";
        var shipped = order.Items.Where(item => !item.ReplacedByItemId.HasValue
            && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true
            && item.WasIssued).ToList();
        var receivedCount = shipped.Count(item => item.Notes?.Contains("[CUSTOMER_RETURN_RECEIVED]", StringComparison.Ordinal) == true);
        return receivedCount == 0 ? null : receivedCount < shipped.Count ? "PartiallyReturned" : "Returned";
    }

    public async Task<Result<IReadOnlyList<OutboundOrderSummaryDto>>> Handle(GetOutboundOrdersQuery request, CancellationToken cancellationToken)
    {
        var orders = await _repository.GetAllAsync(cancellationToken);
        return Result<IReadOnlyList<OutboundOrderSummaryDto>>.Success(orders.Select(Map).ToArray());
    }

    public static OutboundOrderSummaryDto Map(PianoBeauty.Domain.Entities.OutboundOrder order) => new()
    {
        OutboundOrderId = order.OutboundOrderId,
        DispatchOrderId = order.DispatchOrder?.DispatchOrderId,
        OrderCode = order.OrderCode,
        OutboundDate = order.OutboundDate,
        IssuedAt = order.Items
            .Where(item => item.WasIssued && item.InventoryTransaction != null)
            .Select(item => (DateTime?)item.InventoryTransaction!.TransactionDate)
            .OrderBy(date => date)
            .FirstOrDefault(),
        SalesChannel = order.SalesChannel,
        IsLiquidation = order.IsLiquidation,
        Status = order.Status,
        ReturnStatus = GetReturnStatus(order),
        Remarks = order.Remarks,
        ItemCount = order.Items.Count(i => !i.ReplacedByItemId.HasValue
            && i.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true),
        InstrumentIds = order.Items.Where(i => !i.ReplacedByItemId.HasValue
            && i.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true).Select(i => i.InstrumentId).ToList(),
        CreatedAt = order.CreatedAt,
        UpdatedAt = order.UpdatedAt,
        AssignedTo = order.AssignedTo,
        AssignedStaffName = order.AssignedStaff?.FullName ?? order.AssignedStaff?.Username,
        RepairTechnicianNames = order.Items
            .Where(item => item.RepairOrder?.Technician != null)
            .Select(item => item.RepairOrder!.Technician.FullName ?? item.RepairOrder.Technician.Username)
            .Where(name => !string.IsNullOrWhiteSpace(name))
            .Distinct()
            .ToList(),
        RestockPendingCount = order.Items.Count(item =>
            string.Equals(item.Status, "restock_pending", StringComparison.OrdinalIgnoreCase)
            || (string.Equals(order.Status, "Cancelled", StringComparison.OrdinalIgnoreCase)
                && string.Equals(item.Status, "pass", StringComparison.OrdinalIgnoreCase)))
    };
}

public sealed class GetOutboundOrderByIdQueryHandler
    : IRequestHandler<GetOutboundOrderByIdQuery, Result<OutboundOrderDetailDto>>
{
    private readonly IOutboundOrderRepository _repository;
    private readonly IRepairOrderRepository _repairOrderRepository;
    private readonly IRepairPartRepository? _repairPartRepository;
    private readonly IOrderHandoverRepository? _orderHandoverRepository;

    public GetOutboundOrderByIdQueryHandler(
        IOutboundOrderRepository repository,
        IRepairOrderRepository repairOrderRepository,
        IRepairPartRepository? repairPartRepository = null,
        IOrderHandoverRepository? orderHandoverRepository = null)
    {
        _repository = repository;
        _repairOrderRepository = repairOrderRepository;
        _repairPartRepository = repairPartRepository;
        _orderHandoverRepository = orderHandoverRepository;
    }

    internal static RepairOrder? FindLinkedRepairOrder(OutboundOrder order, OutboundOrderItem item,
        IReadOnlyList<RepairOrder> repairOrders, string? handoverCode)
    {
        static bool ContainsCode(string notes, string code) =>
            System.Text.RegularExpressions.Regex.IsMatch(notes,
                $@"(?<![\p{{L}}\p{{N}}_-]){System.Text.RegularExpressions.Regex.Escape(code)}(?![\p{{L}}\p{{N}}_-])");

        var candidates = repairOrders.Where(repair => repair.InstrumentId == item.InstrumentId
            && !string.Equals(repair.Status, "CANCELLED", StringComparison.OrdinalIgnoreCase));
        return candidates.FirstOrDefault(repair => repair.RepairOrderId == item.RepairOrderId)
            ?? candidates.FirstOrDefault(repair => repair.Notes != null
                && (ContainsCode(repair.Notes, order.OrderCode)
                    || (!string.IsNullOrWhiteSpace(handoverCode)
                        && ContainsCode(repair.Notes, $"Bổ sung từ đơn bàn giao {handoverCode}"))));
    }

    public async Task<Result<OutboundOrderDetailDto>> Handle(GetOutboundOrderByIdQuery request, CancellationToken cancellationToken)
    {
        var order = await _repository.GetByIdAsync(request.Id, cancellationToken);
        if (order is null) return Result<OutboundOrderDetailDto>.Failure("Không tìm thấy đơn xuất kho", 404);

        var instrumentIds = order.Items.Select(x => x.InstrumentId).Distinct().ToList();
        var repairOrders = await _repairOrderRepository.GetByInstrumentIdsAsync(instrumentIds, cancellationToken);
        var handover = _orderHandoverRepository == null ? null
            : await _orderHandoverRepository.GetByOutboundOrderIdAsync(order.OutboundOrderId, cancellationToken);
        var repairOrderIds = repairOrders.Select(x => x.RepairOrderId).ToHashSet();
        var repairParts = new List<RepairPart>();
        if (_repairPartRepository != null)
            foreach (var repairOrderId in repairOrderIds)
                repairParts.AddRange(await _repairPartRepository.GetAllAsync(repairOrderId: repairOrderId, cancellationToken: cancellationToken));

        var allDtos = order.Items.Select(item =>
        {
            var ro = FindLinkedRepairOrder(order, item, repairOrders, handover?.HandoverCode);
            if (ro == null)
            {
                var cond = InventoryLifecycle.NormalizeCondition(item.Instrument?.Condition);
                if (cond == "Used")
                {
                    ro = repairOrders.FirstOrDefault(r => r.InstrumentId == item.InstrumentId
                        && !string.Equals(r.Status, "CANCELLED", StringComparison.OrdinalIgnoreCase));
                }
            }

            var removedAfterPassingInspection = item.Notes?.Contains(
                "[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) == true
                && (string.Equals(item.Status, "restock_pending", StringComparison.OrdinalIgnoreCase)
                    || string.Equals(item.Status, "restocked", StringComparison.OrdinalIgnoreCase));
            // restock_pending/restocked describes the warehouse return workflow,
            // not the inspection result.  A removed row only enters this workflow
            // after it was inspected as pass, so keep displaying that result.
            var effectiveStatus = removedAfterPassingInspection ? "pass" : item.Status;
            if (ro != null)
            {
                if (string.Equals(ro.Status, "COMPLETED", StringComparison.OrdinalIgnoreCase))
                {
                    var unconfirmedLegacyPass = order.Status is "Assigned" or "Picking"
                        && !item.WasIssued && !item.InventoryTransactionId.HasValue
                        && !removedAfterPassingInspection
                        && string.Equals(effectiveStatus, "pass", StringComparison.OrdinalIgnoreCase);
                    if (string.IsNullOrEmpty(effectiveStatus) || effectiveStatus.StartsWith("repair_", StringComparison.OrdinalIgnoreCase)
                        || unconfirmedLegacyPass)
                    {
                        // Repair completion makes the instrument ready for picking.
                        // Only the warehouse report can confirm that it was picked.
                        effectiveStatus = null;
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
                RepairTechnicianId = ro?.TechnicianId,
                RepairTechnicianName = ro?.Technician?.FullName ?? ro?.Technician?.Username,
                RepairReportHasParts = ro != null && repairParts.Any(p => p.RepairDetail?.RepairOrderId == ro.RepairOrderId),
                RemovedFromHandover = item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) == true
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

        var activeDtos = allDtos.Where(x => x.ReplacedByItemId == null
            && (!x.RemovedFromHandover || order.Status == "Cancelled")).ToList();

        return Result<OutboundOrderDetailDto>.Success(new OutboundOrderDetailDto
        {
            OutboundOrderId = order.OutboundOrderId,
            DispatchOrderId = order.DispatchOrder?.DispatchOrderId,
            OrderCode = order.OrderCode,
            OutboundDate = order.OutboundDate,
            IssuedAt = order.Items
                .Where(item => item.WasIssued && item.InventoryTransaction != null)
                .Select(item => (DateTime?)item.InventoryTransaction!.TransactionDate)
                .OrderBy(date => date)
                .FirstOrDefault(),
            SalesChannel = order.SalesChannel,
        IsLiquidation = order.IsLiquidation,
        Status = order.Status,
        ReturnStatus = GetOutboundOrdersQueryHandler.GetReturnStatus(order),
            Remarks = order.Remarks,
            ItemCount = activeDtos.Count,
            CreatedBy = order.CreatedBy,
            CreatedAt = order.CreatedAt,
            UpdatedAt = order.UpdatedAt,
            AssignedTo = order.AssignedTo,
            AssignedStaffName = order.AssignedStaff?.FullName ?? order.AssignedStaff?.Username,
            RepairTechnicianNames = repairOrders
                .Where(repair => repair.Technician != null)
                .Select(repair => repair.Technician.FullName ?? repair.Technician.Username)
                .Where(name => !string.IsNullOrWhiteSpace(name))
                .Distinct()
                .ToList(),
            RestockPendingCount = order.Items.Count(item =>
                string.Equals(item.Status, "restock_pending", StringComparison.OrdinalIgnoreCase)
                || (string.Equals(order.Status, "Cancelled", StringComparison.OrdinalIgnoreCase)
                    && string.Equals(item.Status, "pass", StringComparison.OrdinalIgnoreCase))),
            Items = activeDtos.ToArray(),
            AllItems = allDtos.ToArray()
        });
    }
}
