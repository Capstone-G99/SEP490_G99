using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;
using System.Text.Json;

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
        if (order.Status == "Returning")
        {
            return "Returning";
        }

        var shipped = order.Items
            .Where(item => !item.ReplacedByItemId.HasValue
                    && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true
                    && item.WasIssued)
                        .ToList();
        var receivedCount = shipped.Count(item => item.Notes?.Contains("[CUSTOMER_RETURN_RECEIVED]", StringComparison.Ordinal) == true);
        return receivedCount == 0 ? null : receivedCount < shipped.Count ? "PartiallyReturned" : "Returned";
    }

    private static bool IsActiveItem(OutboundOrderItem item)
    {
        return !item.ReplacedByItemId.HasValue
        && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true;
    }

    public static bool IsRepairTechnician(User? user)
    {
        return user?.Role?.RoleCode is "REPAIR_TECHNICIAN" or "TECHNICIAN";
    }

    private static string EffectiveStatus(OutboundOrder order)
    {
        if (order.Status is not ("Picking" or "Inspected"))
        {
            return order.Status;
        }

        var instrumentsComplete = order.Items
            .Where(IsActiveItem)
            .All(item =>
                    item.Status?.Trim().ToLowerInvariant() is "pass" or "unrepairable" or "missing" or "lost" or "damaged" or "scratched");
        var accessoriesComplete = GetOutboundOrderByIdQueryHandler
            .ReadAccessories(order.WorkflowData)
            .Where(item => item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true)
            .All(item => item.Notes != null && System.Text.RegularExpressions.Regex.IsMatch(
                item.Notes,
                @"^\[OUTBOUND_PICKING:status=(pass|missing);available=\d+\]",
                System.Text.RegularExpressions.RegexOptions.IgnoreCase));
        return instrumentsComplete && accessoriesComplete ? "Inspected" : "Picking";
    }

    public async Task<Result<IReadOnlyList<OutboundOrderSummaryDto>>> Handle(GetOutboundOrdersQuery request, CancellationToken cancellationToken)
    {
        var orders = await _repository.GetAllAsync(cancellationToken);
        return Result<IReadOnlyList<OutboundOrderSummaryDto>>.Success(orders.Select(Map).ToArray());
    }

    public static OutboundOrderSummaryDto Map(PianoBeauty.Domain.Entities.OutboundOrder order)
    {
        return new()
        {
            OutboundOrderId = order.OutboundOrderId,
            DispatchOrderId = order.DispatchOrder?.DispatchOrderId,
            OrderCode = order.OrderCode,
            OutboundDate = order.OutboundDate,
            ExpectedDeliveryDate = OutboundDeliverySchedule.Read(order),
            IssuedAt = order.Items
            .Where(item => item.WasIssued && item.InventoryTransaction != null)
            .Select(item => (DateTime?)item.InventoryTransaction!.TransactionDate)
            .OrderBy(date => date)
            .FirstOrDefault(),
            SalesChannel = order.SalesChannel,
            IsLiquidation = order.IsLiquidation,
            Status = EffectiveStatus(order),
            ReturnStatus = GetReturnStatus(order),
            ItemCount = order.Items.Count(IsActiveItem),
            AccessoryCount = GetOutboundOrderByIdQueryHandler
                .ReadAccessories(order.WorkflowData)
            .Where(item => item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true)
            .Sum(item => item.Quantity),
            AllInstrumentsMissing = order.Items.Any(IsActiveItem) && order.Items
                .Where(IsActiveItem)
                .All(item => InventoryLifecycle.IsLostReport(item.Status)),
            CreatedBy = order.CreatedBy,
            CreatedByName = order.Creator?.FullName ?? order.Creator?.Username,
            CustomerName = OrderHandoverDeliveryInfo.Read(order.WorkflowData)?.RecipientName,
            CustomerPhone = OrderHandoverDeliveryInfo.Read(order.WorkflowData)?.RecipientPhone,
            DeliveryAddress = OrderHandoverDeliveryInfo.Read(order.WorkflowData)?.RecipientAddress,
            PaymentDetails = OutboundOrderPaymentDetailsMapping.Read(order),
            InstrumentIds = order.Items.Where(IsActiveItem).Select(i => i.InstrumentId).ToList(),
            CreatedAt = order.CreatedAt,
            UpdatedAt = order.UpdatedAt,
            SaleProductsUpdatedAt = OutboundOrderWorkflowSection.Read(order.WorkflowData, "SALE_PRODUCTS_UPDATED_AT"),
            AssignedTo = order.AssignedTo,
            AssignedStaffName = order.AssignedStaff?.FullName ?? order.AssignedStaff?.Username,
            RepairTechnicianNames = order.Items
            .Where(item => IsRepairTechnician(item.RepairOrder?.Technician))
            .Select(item => item.RepairOrder!.Technician.FullName ?? item.RepairOrder.Technician.Username)
            .Where(name => !string.IsNullOrWhiteSpace(name))
            .Distinct()
            .ToList(),
            RequiresTechnician = order.Items
            .Where(IsActiveItem)
            .Any(item => InventoryLifecycle.NormalizeCondition(item.Instrument?.Condition) != "New"),
            RestockPendingCount = order.Items.Count(item =>
                string.Equals(item.Status, "restock_pending", StringComparison.OrdinalIgnoreCase)
                || (string.Equals(order.Status, "Cancelled", StringComparison.OrdinalIgnoreCase)
                    && string.Equals(item.Status, "pass", StringComparison.OrdinalIgnoreCase)))
            + GetOutboundOrderByIdQueryHandler.ReadAccessories(order.WorkflowData).Count(item => item.Notes?.Contains("[RESTOCK_PENDING]", StringComparison.Ordinal) == true)
        };
    }
}

public sealed class GetOutboundOrderByIdQueryHandler
    : IRequestHandler<GetOutboundOrderByIdQuery, Result<OutboundOrderDetailDto>>
{
    private const string AccessoryStartTag = "[ACCESSORY_ITEMS:";
    private const string AccessoryEndTag = ":ACCESSORY_ITEMS]";

    public static IReadOnlyList<OutboundAccessoryItemDto> ReadAccessories(string? workflowData)
    {
        var start = workflowData?.IndexOf(AccessoryStartTag, StringComparison.Ordinal) ?? -1;
        if (start < 0)
        {
            return [];
        }

        start += AccessoryStartTag.Length;
        var end = workflowData!.IndexOf(AccessoryEndTag, start, StringComparison.Ordinal);
        if (end < 0)
        {
            return [];
        }

        try
        {
            return JsonSerializer.Deserialize<List<OutboundAccessoryItemDto>>(workflowData[start..end],
                new JsonSerializerOptions(JsonSerializerDefaults.Web)) ?? [];
        }
        catch (JsonException) { return []; }
    }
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

    internal static RepairOrder? FindLinkedRepairOrder(
        OutboundOrder order,
        OutboundOrderItem item,
        IReadOnlyList<RepairOrder> repairOrders,
            string? handoverCode)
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
        if (order is null)
        {
            return Result<OutboundOrderDetailDto>.Failure("Không tìm thấy đơn xuất kho", 404);
        }

        var instrumentIds = order.Items.Select(x => x.InstrumentId).Distinct().ToList();
        var repairOrders = await _repairOrderRepository.GetByInstrumentIdsAsync(instrumentIds, cancellationToken);
        // OrderHandovers is no longer a physical table. Outbound order details
        // are now the source of truth for Sale and warehouse workflows.
        OrderHandover? handover = null;
        var repairOrderIds = repairOrders.Select(x => x.RepairOrderId).ToHashSet();
        var repairParts = _repairPartRepository == null
            ? []
            : (await _repairPartRepository.GetByRepairOrderIdsAsync(repairOrderIds, cancellationToken)).ToList();

        var allDtos = order.Items
            .Select(item =>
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

            var returnedAfterPassingInspection = (string.Equals(order.Status, "Cancelled", StringComparison.OrdinalIgnoreCase)
                || item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) == true)
                && (string.Equals(item.Status, "restock_pending", StringComparison.OrdinalIgnoreCase)
                    || string.Equals(item.Status, "restocked", StringComparison.OrdinalIgnoreCase));
            // restock_pending/restocked describes the warehouse return workflow,
            // not the picking result. These items were picked before removal or cancellation.
            var effectiveStatus = returnedAfterPassingInspection ? "pass" : item.Status;
            if (ro != null)
            {
                if (string.Equals(ro.Status, "COMPLETED", StringComparison.OrdinalIgnoreCase))
                {
                    var unconfirmedLegacyPass = order.Status is "Assigned" or "Picking"
                        && !item.WasIssued && !item.InventoryTransactionId.HasValue
                        && !returnedAfterPassingInspection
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
                PurchasePrice = item.Instrument?.PurchasePrice,
                CurrentCostPrice = item.Instrument?.CurrentCostPrice,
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
                RepairTechnicianName = GetOutboundOrdersQueryHandler.IsRepairTechnician(ro?.Technician)
                    ? ro!.Technician!.FullName ?? ro.Technician.Username
                    : null,
                RepairReportHasParts = ro != null && repairParts.Any(p => p.RepairDetail?.RepairOrderId == ro.RepairOrderId),
                RestockPending = string.Equals(item.Status, "restock_pending", StringComparison.OrdinalIgnoreCase),
                Restocked = string.Equals(item.Status, "restocked", StringComparison.OrdinalIgnoreCase),
                RemovedFromHandover = item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) == true
            };
        })
            .ToList();

        var dtoMap = allDtos.ToDictionary(x => x.OutboundOrderItemId);
        foreach (var dto in allDtos)
        {
            if (dto.ReplacedByItemId.HasValue && dtoMap.TryGetValue(dto.ReplacedByItemId.Value, out var parent))
            {
                parent.ReplacementHistory.Add(dto);
            }
        }

        var activeDtos = allDtos
            .Where(x => x.ReplacedByItemId == null
            && (!x.RemovedFromHandover || order.Status == "Cancelled"))
                .ToList();

        return Result<OutboundOrderDetailDto>.Success(new OutboundOrderDetailDto
        {
            CancellationReason = string.Equals(order.Status, "Cancelled", StringComparison.OrdinalIgnoreCase)
                ? ReadCancellationReason(order.WorkflowData) : null,
            SaleNotes = string.Equals(order.Status, "Cancelled", StringComparison.OrdinalIgnoreCase)
                ? null : ReadSaleNotes(order.WorkflowData),
            OutboundOrderId = order.OutboundOrderId,
            DispatchOrderId = order.DispatchOrder?.DispatchOrderId,
            OrderCode = order.OrderCode,
            OutboundDate = order.OutboundDate,
            ExpectedDeliveryDate = OutboundDeliverySchedule.Read(order),
            IssuedAt = order.Items
                .Where(item => item.WasIssued && item.InventoryTransaction != null)
                .Select(item => (DateTime?)item.InventoryTransaction!.TransactionDate)
                .OrderBy(date => date)
                .FirstOrDefault(),
            SalesChannel = order.SalesChannel,
            IsLiquidation = order.IsLiquidation,
            Status = order.Status,
            ReturnStatus = GetOutboundOrdersQueryHandler.GetReturnStatus(order),
            ItemCount = activeDtos.Count,
            CreatedBy = order.CreatedBy,
            CreatedByName = order.Creator?.FullName ?? order.Creator?.Username,
            CustomerName = OrderHandoverDeliveryInfo.Read(order.WorkflowData)?.RecipientName,
            CustomerPhone = OrderHandoverDeliveryInfo.Read(order.WorkflowData)?.RecipientPhone,
            DeliveryAddress = OrderHandoverDeliveryInfo.Read(order.WorkflowData)?.RecipientAddress,
            PaymentDetails = OutboundOrderPaymentDetailsMapping.Read(order),
            DeliveryInfo = OrderHandoverDeliveryInfo.Read(order.WorkflowData),
            Notes = OrderHandoverDeliveryInfo.Read(order.WorkflowData)?.DeliveryNotes,
            Accessories = ReadAccessories(order.WorkflowData),
            CreatedAt = order.CreatedAt,
            UpdatedAt = order.UpdatedAt,
            AssignedTo = order.AssignedTo,
            AssignedStaffName = order.AssignedStaff?.FullName ?? order.AssignedStaff?.Username,
            RepairTechnicianNames = repairOrders
                .Where(repair => GetOutboundOrdersQueryHandler.IsRepairTechnician(repair.Technician))
                .Select(repair => repair.Technician.FullName ?? repair.Technician.Username)
                .Where(name => !string.IsNullOrWhiteSpace(name))
                .Distinct()
                .ToList(),
            RequiresTechnician = order.Items
                .Where(item => !item.ReplacedByItemId.HasValue
                    && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true)
                .Any(item => InventoryLifecycle.NormalizeCondition(item.Instrument?.Condition) != "New"),
            RestockPendingCount = order.Items.Count(item =>
                string.Equals(item.Status, "restock_pending", StringComparison.OrdinalIgnoreCase)
                || (string.Equals(order.Status, "Cancelled", StringComparison.OrdinalIgnoreCase)
                    && string.Equals(item.Status, "pass", StringComparison.OrdinalIgnoreCase)))
                + ReadAccessories(order.WorkflowData).Count(item => item.Notes?.Contains("[RESTOCK_PENDING]", StringComparison.Ordinal) == true),
            Items = activeDtos.ToArray(),
            AllItems = allDtos.ToArray()
        });
    }

    private static string? ReadCancellationReason(string? workflowData)
    {
        foreach (var notes in new[] { OutboundOrderWorkflowSection.Read(workflowData, "SALE_NOTES"),
            OrderHandoverDeliveryInfo.Read(workflowData)?.DeliveryNotes })
        {
            var match = System.Text.RegularExpressions.Regex.Match(
                notes ?? "",
                @"(?:^|[\r\n])[ \t]*Lý do hủy(?: đơn)?:[ \t]*([\s\S]*)",
                System.Text.RegularExpressions.RegexOptions.IgnoreCase);
            if (match.Success)
            {
                return match.Groups[1].Value.Trim();
            }
        }
        return null;
    }

    private static string? ReadSaleNotes(string? workflowData)
    {
        var stored = OutboundOrderWorkflowSection.Read(workflowData, "SALE_NOTES");
        if (!string.IsNullOrWhiteSpace(stored))
        {
            return stored;
        }

        var match = System.Text.RegularExpressions.Regex.Match(
            workflowData ?? "",
                    @"(?:^|\r?\n)Ghi chú từ Sale:[ \t]*([\s\S]*?)(?=\r?\n\[[A-Z_]+:|$)",
                    System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        return match.Success ? match.Groups[1].Value.Trim() : null;
    }
}

public sealed record OwnsOutboundOrderQuery(long Id) : IRequest<bool>;

public sealed class OwnsOutboundOrderQueryHandler(IOutboundOrderRepository orders, ICurrentUserService actor)
    : IRequestHandler<OwnsOutboundOrderQuery, bool>
{
    public async Task<bool> Handle(OwnsOutboundOrderQuery request, CancellationToken ct)
    {
        return actor.UserId is long userId && (await orders.GetByIdAsync(request.Id, ct))?.CreatedBy == userId;
    }
}
