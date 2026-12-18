using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Inventory.Queries;
using PianoBeauty.Domain.Entities;
using System.Text.Json;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

// Compatibility adapter for the retired /order-handovers API. OutboundOrders
// is the sole source of truth; this repository never accesses legacy tables.
public sealed class OrderHandoverRepository(PianoBeautyDbContext context) : IOrderHandoverRepository
{
    private IQueryable<OutboundOrder> Query()
    {
        return context.OutboundOrders
        .Include(order => order.Creator)
            .Include(order => order.DispatchOrder)
        .Include(order => order.Items)
            .ThenInclude(item => item.Instrument)
            .ThenInclude(item => item.Model)
            .ThenInclude(model => model.Brand)
        .Include(order => order.Items)
            .ThenInclude(item => item.Instrument)
            .ThenInclude(item => item.Location);
    }

    private async Task<OrderHandover> ProjectAsync(OutboundOrder order, CancellationToken ct)
    {
        var accessoryPlan = GetOutboundOrderByIdQueryHandler.ReadAccessories(order.WorkflowData);
        var ids = accessoryPlan.Select(item => item.AccessoryId).Distinct().ToList();
        var accessories = ids.Count == 0
            ? new Dictionary<long, Accessory>()
            : await context.Accessories
                .AsNoTracking()
                .Where(item => ids.Contains(item.AccessoryId))
                .ToDictionaryAsync(item => item.AccessoryId, ct);
        return Project(order, accessories, accessoryPlan);
    }

    private static OrderHandover Project(
        OutboundOrder order,
        IReadOnlyDictionary<long, Accessory> accessories,
        IReadOnlyList<OutboundAccessoryItemDto>? accessoryPlan = null)
    {
        var delivery = OrderHandoverDeliveryInfo.Read(order.WorkflowData);
        accessoryPlan ??= GetOutboundOrderByIdQueryHandler.ReadAccessories(order.WorkflowData);
        var result = new OrderHandover
        {
            OrderHandoverId = order.OutboundOrderId,
            HandoverCode = order.OrderCode,
            SaleStaffId = order.CreatedBy,
            SaleStaff = order.Creator,
            CustomerName = delivery?.RecipientName ?? string.Empty,
            CustomerPhone = delivery?.RecipientPhone,
            DeliveryAddress = delivery?.RecipientAddress,
            SalesChannel = order.SalesChannel,
            ExpectedDeliveryDate = OutboundDeliverySchedule.Read(order),
            Status = MapStatus(order),
            Notes = delivery?.DeliveryNotes,
            OutboundOrderId = order.OutboundOrderId,
            OutboundOrder = order,
            CreatedAt = order.CreatedAt,
            UpdatedAt = order.UpdatedAt
        };
        foreach (var item in order.Items)
        {
            result.Items.Add(new OrderHandoverItem
            {
                OrderHandoverItemId = item.OutboundOrderItemId,
                OrderHandoverId = order.OutboundOrderId,
                InstrumentId = item.InstrumentId,
                Quantity = 1,
                SalePrice = item.SalePrice,
                Notes = item.Notes,
                Instrument = item.Instrument,
                OrderHandover = result
            });
        }

        foreach (var item in accessoryPlan)
        {
            result.Items.Add(new OrderHandoverItem
            {
                OrderHandoverItemId = item.AccessoryId,
                OrderHandoverId = order.OutboundOrderId,
                AccessoryId = item.AccessoryId,
                Quantity = item.Quantity,
                SalePrice = item.SalePrice,
                Notes = item.Notes,
                Accessory = accessories.GetValueOrDefault(item.AccessoryId),
                OrderHandover = result
            });
        }

        return result;
    }

    private static string MapStatus(OutboundOrder order)
    {
        return order.Status switch
        {
            "Cancelled" => "CANCELLED",
            "Completed" => "COMPLETED",
            "Failed" => "RETURNED",
            "Returning" => "RETURNED",
            "PendingDispatch" => "PENDING_DISPATCH",
            "Dispatched" => "DISPATCHED",
            "Inspected" => "INSPECTED",
            "Picking" => "PICKING",
            "Assigned" => "WAITING_PICKING",
            "PendingReview" => "PENDING",
            _ => order.Status.ToUpperInvariant()
        };
    }

    public async Task<IReadOnlyList<OrderHandover>> GetAllAsync(
        string? status = null,
        string? search = null,
        CancellationToken cancellationToken = default)
    {
        var query = Query().AsNoTracking();
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(order => order.OrderCode.ToLower().Contains(term)
                || (order.Creator.FullName != null && order.Creator.FullName.ToLower().Contains(term))
                || order.Creator.Username.ToLower().Contains(term));
        }
        var orders = await query
            .OrderByDescending(order => order.CreatedAt)
            .ToListAsync(cancellationToken);
        var plans = orders
            .Select(order => GetOutboundOrderByIdQueryHandler.ReadAccessories(order.WorkflowData))
            .ToList();
        var allAccessoryIds = plans
            .SelectMany(plan => plan.Select(item => item.AccessoryId))
            .Distinct()
            .ToList();
        var accessories = allAccessoryIds.Count == 0
            ? new Dictionary<long, Accessory>()
            : await context.Accessories
                .AsNoTracking()
                .Where(item => allAccessoryIds.Contains(item.AccessoryId))
                .ToDictionaryAsync(item => item.AccessoryId, cancellationToken);
        var result = new List<OrderHandover>(orders.Count);
        for (var i = 0; i < orders.Count; i++)
        {
            result.Add(Project(orders[i], accessories, plans[i]));
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            var requested = status.Trim().ToUpperInvariant();
            result = result
                .Where(item => requested is "WAITING_PICKING" or "OUTBOUND_CREATED"
                ? item.Status is "WAITING_PICKING" or "OUTBOUND_CREATED" : item.Status == requested)
                    .ToList();
        }
        return result;
    }

    public async Task<OrderHandover?> GetByIdAsync(long id, CancellationToken cancellationToken = default)
    {
        var order = await Query().FirstOrDefaultAsync(item => item.OutboundOrderId == id, cancellationToken);
        return order == null ? null : await ProjectAsync(order, cancellationToken);
    }

    public Task<OrderHandover?> GetByOutboundOrderIdAsync(long id, CancellationToken cancellationToken = default)
    {
        return GetByIdAsync(id, cancellationToken);
    }

    public Task<bool> CodeExistsAsync(
        string code,
        long? excludeId = null,
        CancellationToken cancellationToken = default)
    {
        return context.OutboundOrders.AnyAsync(order => order.OrderCode == code
            && (!excludeId.HasValue || order.OutboundOrderId != excludeId), cancellationToken);
    }

    public Task<OrderHandover> AddAsync(OrderHandover handover, CancellationToken cancellationToken = default)
    {
        throw new InvalidOperationException("Create an OutboundOrder instead of an OrderHandover.");
    }

    public async Task UpdateAsync(OrderHandover handover, CancellationToken cancellationToken = default)
    {
        var order = await Query().FirstOrDefaultAsync(item => item.OutboundOrderId == handover.OrderHandoverId, cancellationToken)
            ?? throw new InvalidOperationException("OutboundOrder not found.");
        var delivery = OrderHandoverDeliveryInfo.Read(order.WorkflowData) ?? new();
        delivery.RecipientName = handover.CustomerName;
        delivery.RecipientPhone = handover.CustomerPhone;
        delivery.RecipientAddress = handover.DeliveryAddress;
        delivery.DeliveryNotes = handover.Notes;
        order.WorkflowData = OrderHandoverDeliveryInfo.Write(order.WorkflowData, delivery);
        order.Status = handover.Status.ToUpperInvariant() switch
        {
            "CANCELLED" => "Cancelled",
            "COMPLETED" => "Completed",
            "RETURNED" => "Failed",
            "PENDING_DISPATCH" => "PendingDispatch",
            "DISPATCHED" or "DELIVERING" => "Dispatched",
            "INSPECTED" => "Inspected",
            "PICKING" => "Picking",
            "WAITING_PICKING" => "Assigned",
            "PENDING" => "PendingReview",
            _ => order.Status
        };
        foreach (var projectedItem in handover.Items.Where(item => item.InstrumentId.HasValue))
        {
            var item = order.Items.FirstOrDefault(row => row.OutboundOrderItemId == projectedItem.OrderHandoverItemId);
            if (item == null)
            {
                continue;
            }

            item.Status = projectedItem.Notes?.Contains("[RESTOCK_PENDING]", StringComparison.Ordinal) == true
                            ? "restock_pending" : item.Status;
            item.Notes = projectedItem.Notes;
        }
        var accessoryPlan = handover.Items
            .Where(item => item.AccessoryId.HasValue)
            .Select(item => new OutboundAccessoryItemDto
        {
            AccessoryId = item.AccessoryId!.Value,
            Quantity = item.Quantity,
            SalePrice = item.SalePrice,
            Notes = item.Notes
        })
            .ToList();
        if (accessoryPlan.Count > 0)
        {
            order.WorkflowData = UpsertSection(
                order.WorkflowData,
                "ACCESSORY_ITEMS",
                        JsonSerializer.Serialize(accessoryPlan, new JsonSerializerOptions(JsonSerializerDefaults.Web)));
        }

        order.UpdatedAt = DateTime.UtcNow;
        order.Revision++;
        await context.SaveChangesAsync(cancellationToken);
    }

    private static string UpsertSection(string? source, string section, string content)
    {
        var text = source ?? string.Empty;
        var startTag = $"[{section}:";
        var endTag = $":{section}]";
        var start = text.IndexOf(startTag, StringComparison.Ordinal);
        var end = start < 0 ? -1 : text.IndexOf(endTag, start, StringComparison.Ordinal);
        if (end >= 0)
        {
            text = text.Remove(start, end + endTag.Length - start).Trim();
        }

        return string.IsNullOrWhiteSpace(text) ? $"{startTag}{content}{endTag}"
                    : $"{text}\n{startTag}{content}{endTag}";
    }

    public Task DeleteAsync(OrderHandover handover, CancellationToken cancellationToken = default)
    {
        throw new InvalidOperationException("Delete or cancel the OutboundOrder instead.");
    }
}
