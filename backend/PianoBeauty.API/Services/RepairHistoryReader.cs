using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.Services;

public sealed class RepairHistoryReader(PianoBeautyDbContext db)
{
    public sealed record InstrumentSnapshot(long InstrumentId, string SerialNumber, string? ModelName,
        string? MakerName, string? Condition, string? Status, string? Location);
    public sealed record HistoryEvent(string Id, DateTime? At, string Action, string? Actor,
        string? Reference, string? Note, string? FromLocation = null, string? ToLocation = null);
    public sealed record RelatedOrder(long OutboundOrderId, string OrderCode, string Status,
        string? HandoverCode, string? CreatedBy, string? AssignedStaff);
    public sealed record Result(long RepairOrderId, string Status, InstrumentSnapshot Instrument,
        List<HistoryEvent> Events, List<RelatedOrder> RelatedOrders, string? Notes);

    private static string StatusLabel(string status) => status switch
    {
        "PENDING" => "Chờ kiểm định", "INSPECTING" => "Đang kiểm định",
        "PENDING_REVIEW" => "Chờ duyệt", "APPROVED" => "Đã duyệt",
        "REJECTED" => "Từ chối", "COMPLETED" => "Hoàn thành",
        "UNREPAIRABLE" => "Không thể sửa chữa", "CANCELLED" => "Đã hủy",
        _ => status
    };

    private static string? LocationName(WarehouseLocation? location)
    {
        if (location == null) return null;
        var parts = new[] { location.Zone, location.Aisle, location.Rack }
            .Where(value => !string.IsNullOrWhiteSpace(value));
        var label = string.Join(" - ", parts);
        return string.IsNullOrWhiteSpace(label) ? location.LocationName ?? location.LocationCode : label;
    }

    public async Task<Result?> Read(long repairOrderId, CancellationToken ct)
    {
        var order = await db.RepairOrders.AsNoTracking()
            .Include(r => r.Instrument).ThenInclude(i => i.Model).ThenInclude(m => m.Brand)
            .Include(r => r.Instrument).ThenInclude(i => i.Location)
            .SingleOrDefaultAsync(r => r.RepairOrderId == repairOrderId, ct);
        if (order == null) return null;
        var instrument = order.Instrument;
        var source = await new InventoryAuditItemHistory(db).Read(new JsonObject
        {
            ["type"] = "INSTRUMENT", ["instrumentId"] = instrument.InstrumentId
        }, ct);
        var locationIds = source.Events.SelectMany(e => new[] { e.FromLocationId, e.ToLocationId })
            .Where(id => id.HasValue).Select(id => id!.Value).Distinct().ToList();
        var locations = locationIds.Count == 0 ? new Dictionary<long, WarehouseLocation>() : await db.WarehouseLocations.AsNoTracking()
            .Where(l => locationIds.Contains(l.LocationId)).ToDictionaryAsync(l => l.LocationId, ct);
        string? Location(long? id) => id.HasValue
            ? locations.TryGetValue(id.Value, out var location) ? LocationName(location) : $"Vị trí #{id}"
            : null;
        var events = source.Events.Select(e => new HistoryEvent(e.Id, e.At, e.Action, e.Actor,
            e.Reference, e.Note, Location(e.FromLocationId), Location(e.ToLocationId))).ToList();

        var reports = await db.RepairDetails.AsNoTracking()
            .Include(d => d.RepairOrder).ThenInclude(r => r.Technician)
            .Where(d => d.RepairOrder.InstrumentId == instrument.InstrumentId).ToListAsync(ct);
        var reportIds = reports.Select(d => d.RepairDetailId).ToList();
        var parts = reportIds.Count == 0 ? new List<RepairPart>() : await db.RepairParts.AsNoTracking().Where(p => reportIds.Contains(p.RepairDetailId)).ToListAsync(ct);
        foreach (var report in reports)
        {
            var reportParts = parts.Where(p => p.RepairDetailId == report.RepairDetailId).ToList();
            var partSummary = reportParts.Count == 0 ? "Không kèm linh kiện."
                : "Linh kiện: " + string.Join("; ", reportParts.Select(p => $"{p.PartName} × {p.Quantity:0.##}"));
            events.Add(new($"repair-report-{report.RepairDetailId}", report.CreatedAt,
                report.RepairType == "MATERIAL_SUPPLEMENT" ? "Lập phiếu đề xuất bổ sung" : "Tạo báo cáo kiểm định",
                report.RepairOrder.Technician?.FullName,
                $"Phiếu sửa chữa #{report.RepairOrderId} · Báo cáo #{report.RepairDetailId}",
                $"{report.Description}\n{partSummary}\nTrạng thái báo cáo hiện tại: {StatusLabel(report.Status)}"));
        }

        var repairIds = reports.Select(r => r.RepairOrderId).Append(repairOrderId).Distinct().ToList();
        var materialLogs = await db.BusinessAuditEntries.AsNoTracking()
            .Where(a => a.EntityType == "RepairOrder" && repairIds.Contains(a.EntityId)
                && (a.Action == "RepairMaterialUsage" || a.Action == "RepairMaterialSupplement"))
            .ToListAsync(ct);
        var performerIds = materialLogs.Select(a => a.PerformedBy).Distinct().ToList();
        var performers = await db.Users.AsNoTracking().Where(u => performerIds.Contains(u.UserId))
            .ToDictionaryAsync(u => u.UserId, u => u.FullName ?? u.Username, ct);
        foreach (var log in materialLogs)
        {
            var value = JsonNode.Parse(log.AfterValue);
            var action = log.Action == "RepairMaterialSupplement" ? "Đề xuất bổ sung linh kiện"
                : (value?["ReturnedQuantity"]?.GetValue<int>() ?? 0) > 0 ? "Hoàn linh kiện dư về kho" : "Chốt thực dùng linh kiện";
            events.Add(new($"repair-material-audit-{log.BusinessAuditEntryId}", log.OccurredAt, action,
                performers.GetValueOrDefault(log.PerformedBy) ?? $"User #{log.PerformedBy}",
                $"Phiếu sửa chữa #{log.EntityId}", value?["Note"]?.GetValue<string>()));
        }

        var outboundItems = await db.OutboundOrderItems.AsNoTracking()
            .Include(i => i.OutboundOrder).ThenInclude(o => o.Creator)
            .Include(i => i.OutboundOrder).ThenInclude(o => o.AssignedStaff)
            .Where(i => i.InstrumentId == instrument.InstrumentId).ToListAsync(ct);
        var outboundIds = outboundItems.Select(i => i.OutboundOrderId).Distinct().ToList();
        var handovers = outboundIds.Count == 0 ? new List<OrderHandover>() : await db.OrderHandovers.AsNoTracking().Include(h => h.SaleStaff)
            .Where(h => h.OutboundOrderId.HasValue && outboundIds.Contains(h.OutboundOrderId.Value)).ToListAsync(ct);
        var relatedOrders = outboundItems.GroupBy(i => i.OutboundOrderId).Select(group =>
        {
            var outbound = group.First().OutboundOrder;
            var handover = handovers.FirstOrDefault(h => h.OutboundOrderId == outbound.OutboundOrderId);
            events.Add(new($"outbound-request-{outbound.OutboundOrderId}", outbound.CreatedAt, "Lập đơn xuất liên quan",
                outbound.Creator?.FullName, outbound.OrderCode, "Đàn được ghi trong danh sách đơn xuất."));
            return new RelatedOrder(outbound.OutboundOrderId, outbound.OrderCode, outbound.Status,
                handover?.HandoverCode, outbound.Creator?.FullName, outbound.AssignedStaff?.FullName);
        }).ToList();
        foreach (var handover in handovers)
            events.Add(new($"handover-{handover.OrderHandoverId}", handover.CreatedAt, "Lập đơn bàn giao liên quan",
                handover.SaleStaff?.FullName, handover.HandoverCode, null));

        return new(order.RepairOrderId, order.Status,
            new(instrument.InstrumentId, instrument.SerialNumber ?? instrument.InventoryNumber,
                instrument.Model?.ModelName, instrument.Model?.Brand?.BrandName,
                instrument.Condition, instrument.Status, LocationName(instrument.Location)),
            events.OrderByDescending(e => e.At).ThenBy(e => e.Id).ToList(), relatedOrders, order.Notes);
    }
}
