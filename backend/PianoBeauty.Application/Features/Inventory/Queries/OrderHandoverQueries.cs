using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.Inventory.Queries;

public record GetOrderHandoversQuery(string? Status = null, string? Search = null)
    : IRequest<Result<IReadOnlyList<OrderHandoverSummaryDto>>>;

public record GetOrderHandoverByIdQuery(long Id)
    : IRequest<Result<OrderHandoverDetailDto>>;

public static class OrderHandoverStatusResolver
{
    public static string ResolveEffectiveStatus(PianoBeauty.Domain.Entities.OrderHandover h)
    {
        if (string.Equals(h.Status, "CANCELLED", System.StringComparison.OrdinalIgnoreCase))
        {
            return "CANCELLED";
        }

        if (h.OutboundOrder != null)
        {
            var outStatus = h.OutboundOrder.Status;
            var dispStatus = h.OutboundOrder.DispatchOrder?.Status;

            if (string.Equals(outStatus, "Cancelled", System.StringComparison.OrdinalIgnoreCase))
            {
                return "CANCELLED";
            }

            if (string.Equals(dispStatus, "Delivered", System.StringComparison.OrdinalIgnoreCase) ||
                string.Equals(outStatus, "Completed", System.StringComparison.OrdinalIgnoreCase))
            {
                return "COMPLETED";
            }

            if (string.Equals(dispStatus, "Returned", System.StringComparison.OrdinalIgnoreCase) ||
                string.Equals(outStatus, "Failed", System.StringComparison.OrdinalIgnoreCase))
            {
                return "RETURNED";
            }

            if (string.Equals(dispStatus, "Delivering", System.StringComparison.OrdinalIgnoreCase))
            {
                return "DELIVERING";
            }

            if (string.Equals(outStatus, "PendingDispatch", System.StringComparison.OrdinalIgnoreCase) ||
                string.Equals(dispStatus, "PendingDispatch", System.StringComparison.OrdinalIgnoreCase))
            {
                return "PENDING_DISPATCH";
            }

            if (string.Equals(outStatus, "Dispatched", System.StringComparison.OrdinalIgnoreCase) ||
                h.OutboundOrder.DispatchOrder != null)
            {
                return "DISPATCHED";
            }

            if (string.Equals(outStatus, "Inspected", System.StringComparison.OrdinalIgnoreCase))
            {
                return "INSPECTED";
            }

            if (string.Equals(outStatus, "Picking", System.StringComparison.OrdinalIgnoreCase) ||
                string.Equals(outStatus, "Assigned", System.StringComparison.OrdinalIgnoreCase))
            {
                return "PICKING";
            }

            if (string.Equals(outStatus, "WaitingPicking", System.StringComparison.OrdinalIgnoreCase))
            {
                return "WAITING_PICKING";
            }

            if (string.Equals(outStatus, "PendingReview", System.StringComparison.OrdinalIgnoreCase))
            {
                return string.Equals(h.Status, "WAITING_PICKING", System.StringComparison.OrdinalIgnoreCase)
                                ? "WAITING_PICKING"
                                : "PENDING";
            }
        }

        return h.Status;
    }
}

public sealed class GetOrderHandoversQueryHandler
    : IRequestHandler<GetOrderHandoversQuery, Result<IReadOnlyList<OrderHandoverSummaryDto>>>
{
    private static long? GetCancelledByUserId(string? notes)
    {
        var match = System.Text.RegularExpressions.Regex.Match(notes ?? "", @"\[CANCELLED_BY_USER_ID:(\d+)\]");
        return match.Success && long.TryParse(match.Groups[1].Value, out var id) ? id : null;
    }

    private readonly IOrderHandoverRepository _repository;

    public GetOrderHandoversQueryHandler(IOrderHandoverRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<IReadOnlyList<OrderHandoverSummaryDto>>> Handle(
        GetOrderHandoversQuery request,
        CancellationToken cancellationToken)
    {
        var handovers = await _repository.GetAllAsync(request.Status, request.Search, cancellationToken);

        var dtos = handovers
            .Select(h => new OrderHandoverSummaryDto
        {
            OrderHandoverId = h.OrderHandoverId,
            HandoverCode = h.HandoverCode,
            SaleStaffId = h.SaleStaffId,
            SaleStaffName = h.SaleStaff?.FullName ?? h.SaleStaff?.Username ?? "Sale Staff",
            CustomerName = h.CustomerName,
            CustomerPhone = h.CustomerPhone,
            DeliveryAddress = h.DeliveryAddress,
            DeliveryInfo = OrderHandoverDeliveryInfo.Read(h.OutboundOrder?.WorkflowData),
            PaymentDetails = OutboundOrderPaymentDetailsMapping.Read(h.OutboundOrder),
            SalesChannel = h.SalesChannel,
            ExpectedDeliveryDate = h.ExpectedDeliveryDate,
            Status = OrderHandoverStatusResolver.ResolveEffectiveStatus(h),
            Notes = h.Notes,
            CancelledByUserId = GetCancelledByUserId(h.Notes),
            OutboundOrderId = h.OutboundOrderId,
            OutboundOrderCode = h.OutboundOrder?.OrderCode,
            ItemCount = h.Items
                .Where(i => i.Notes?.Contains("[REMOVED_FROM_HANDOVER]", System.StringComparison.Ordinal) != true)
                .Sum(i => i.Quantity),
            InstrumentCount = h.Items
                .Where(i => i.InstrumentId.HasValue && i.Notes?.Contains("[REMOVED_FROM_HANDOVER]", System.StringComparison.Ordinal) != true)
                .Sum(i => i.Quantity),
            AccessoryCount = h.Items
                .Where(i => i.AccessoryId.HasValue && i.Notes?.Contains("[REMOVED_FROM_HANDOVER]", System.StringComparison.Ordinal) != true)
                .Sum(i => i.Quantity),
            TotalAmount = h.Items
                .Where(i => i.Notes?.Contains("[REMOVED_FROM_HANDOVER]", System.StringComparison.Ordinal) != true)
                .Sum(i => (i.SalePrice ?? 0) * i.Quantity),
            CreatedAt = h.CreatedAt,
            UpdatedAt = h.UpdatedAt
        })
            .ToList();

        return Result<IReadOnlyList<OrderHandoverSummaryDto>>.Success(dtos);
    }
}

public sealed class GetOrderHandoverByIdQueryHandler
    : IRequestHandler<GetOrderHandoverByIdQuery, Result<OrderHandoverDetailDto>>
{
    private static long? GetCancelledByUserId(string? notes)
    {
        var match = System.Text.RegularExpressions.Regex.Match(notes ?? "", @"\[CANCELLED_BY_USER_ID:(\d+)\]");
        return match.Success && long.TryParse(match.Groups[1].Value, out var id) ? id : null;
    }

    private readonly IOrderHandoverRepository _repository;

    public GetOrderHandoverByIdQueryHandler(IOrderHandoverRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<OrderHandoverDetailDto>> Handle(
        GetOrderHandoverByIdQuery request,
        CancellationToken cancellationToken)
    {
        var h = await _repository.GetByIdAsync(request.Id, cancellationToken);
        if (h == null)
        {
            return Result<OrderHandoverDetailDto>.Failure("Không tìm thấy đơn bàn giao", 404);
        }

        var items = h.Items
            .Select(i => new OrderHandoverItemDto
        {
            OrderHandoverItemId = i.OrderHandoverItemId,
            OrderHandoverId = i.OrderHandoverId,
            InstrumentId = i.InstrumentId,
            AccessoryId = i.AccessoryId,
            ItemType = i.AccessoryId.HasValue ? "ACCESSORY" : "INSTRUMENT",
            AccessoryCode = i.Accessory?.AccessoryCode,
            AccessoryName = i.Accessory?.AccessoryName,
            Unit = i.Accessory?.Unit,
            Quantity = i.Quantity,
            InventoryNumber = i.Instrument?.InventoryNumber ?? "",
            SerialNumber = i.Instrument?.SerialNumber,
            BrandName = i.Instrument?.Model?.Brand?.BrandName,
            ModelName = i.Instrument?.Model?.ModelName,
            Condition = i.Instrument?.Condition,
            InstrumentStatus = i.Instrument?.Status,
            LocationName = i.Instrument?.Location?.LocationName,
            SalePrice = i.SalePrice ?? i.Instrument?.SellingPrice,
            Notes = i.Notes,
            RemovedFromHandover = i.Notes?.Contains("[REMOVED_FROM_HANDOVER]", System.StringComparison.Ordinal) == true
        })
            .ToList();

        var activeItems = items.Where(item => !item.RemovedFromHandover).ToList();
        return Result<OrderHandoverDetailDto>.Success(new OrderHandoverDetailDto
        {
            OrderHandoverId = h.OrderHandoverId,
            HandoverCode = h.HandoverCode,
            SaleStaffId = h.SaleStaffId,
            SaleStaffName = h.SaleStaff?.FullName ?? h.SaleStaff?.Username ?? "Sale Staff",
            CustomerName = h.CustomerName,
            CustomerPhone = h.CustomerPhone,
            DeliveryAddress = h.DeliveryAddress,
            DeliveryInfo = OrderHandoverDeliveryInfo.Read(h.OutboundOrder?.WorkflowData),
            PaymentDetails = OutboundOrderPaymentDetailsMapping.Read(h.OutboundOrder),
            SalesChannel = h.SalesChannel,
            ExpectedDeliveryDate = h.ExpectedDeliveryDate,
            Status = OrderHandoverStatusResolver.ResolveEffectiveStatus(h),
            Notes = h.Notes,
            CancelledByUserId = GetCancelledByUserId(h.Notes),
            OutboundOrderId = h.OutboundOrderId,
            OutboundOrderCode = h.OutboundOrder?.OrderCode,
            ItemCount = activeItems.Sum(i => i.Quantity),
            InstrumentCount = activeItems.Where(i => i.InstrumentId.HasValue).Sum(i => i.Quantity),
            AccessoryCount = activeItems.Where(i => i.AccessoryId.HasValue).Sum(i => i.Quantity),
            TotalAmount = activeItems.Sum(i => (i.SalePrice ?? 0) * i.Quantity),
            CreatedAt = h.CreatedAt,
            UpdatedAt = h.UpdatedAt,
            Items = items
        });
    }
}
