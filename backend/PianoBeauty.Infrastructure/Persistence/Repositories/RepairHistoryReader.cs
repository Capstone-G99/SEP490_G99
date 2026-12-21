using PianoBeauty.Application.Features.Inventory.DTOs;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Repairs.DTOs;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;
using AssignmentResult = PianoBeauty.Application.Features.Repairs.DTOs.RepairAssignmentHistoryDto;
using HistoryEvent = PianoBeauty.Application.Features.Repairs.DTOs.RepairHistoryEventDto;
using InstrumentSnapshot = PianoBeauty.Application.Features.Repairs.DTOs.RepairInstrumentSnapshotDto;
using RelatedOrder = PianoBeauty.Application.Features.Repairs.DTOs.RepairRelatedOrderDto;
using RepairHistoryResult = PianoBeauty.Application.Features.Repairs.DTOs.RepairHistoryDto;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class RepairHistoryReader(PianoBeautyDbContext db) : IRepairHistoryRepository
{
    private static bool IsAssignmentEvent(HistoryEvent entry)
    {
        return entry.Id.StartsWith("repair-deadline-", StringComparison.Ordinal);
    }

    public async Task<AssignmentResult?> ReadAssignment(long assignmentId, CancellationToken ct)
    {
        var orderIds = await db
            .Set<RepairAssignmentItem>()
            .AsNoTracking()
            .Where(item => item.RepairAssignmentId == assignmentId)
            .Select(item => item.RepairOrderId)
                .OrderBy(id => id)
                .ToListAsync(ct);
        if (orderIds.Count == 0)
        {
            return null;
        }

        var events = new List<HistoryEvent>();
        var initialAssignments = new List<HistoryEvent>();
        var decisions = new HashSet<(DateTime?, string, string?, string?)>();
        var relatedOrders = new Dictionary<long, RelatedOrder>();
        foreach (var orderId in orderIds)
        {
            var history = await Read(orderId, ct);
            if (history == null)
            {
                continue;
            }

            var label = string.Join(" · ", new[] { history.Instrument.ModelName, history.Instrument.SerialNumber }
                            .Where(value => !string.IsNullOrWhiteSpace(value)));
            foreach (var entry in history.Events)
            {
                if (entry.Id == $"repair-{orderId}")
                {
                    initialAssignments.Add(entry with
                    {
                        InstrumentLabel = label
                    });
                }
                else if (!IsAssignmentEvent(entry))
                {
                    events.Add(entry with
                    {
                        InstrumentLabel = label
                    });
                }
                else if (decisions.Add((entry.At, entry.Action, entry.Actor, entry.Note)))
                {
                    events.Add(entry);
                }
            }
            foreach (var source in history.RelatedOrders)
            {
                relatedOrders.TryAdd(source.OutboundOrderId, source);
            }
        }

        if (initialAssignments.Count > 0)
        {
            var actors = initialAssignments
                .Select(entry => entry.Actor)
                .Where(name => !string.IsNullOrWhiteSpace(name))
                .Distinct();
            var notes = initialAssignments
                .Select(entry => entry.Note)
                .Where(note => !string.IsNullOrWhiteSpace(note))
                .Distinct();
            events.Add(new(
                $"repair-assignment-{assignmentId}",
                initialAssignments.Min(entry => entry.At),
                "Giao sửa chữa",
                string.Join(", ", actors),
                    $"SC-{assignmentId}",
                    string.Join("\n", notes),
                InstrumentLabel: string.Join(", ", initialAssignments.Select(entry => entry.InstrumentLabel))));
        }

        return new(
            assignmentId,
            orderIds.Count,
            events.OrderByDescending(e => e.At).ThenBy(e => e.Id).ToList(),
            relatedOrders.Values.ToList());
    }

    private static string StatusLabel(string status)
    {
        return status switch
        {
            "PENDING" => "Chờ kiểm định",
            "INSPECTING" => "Đang kiểm định",
            "PENDING_REVIEW" => "Chờ duyệt",
            "APPROVED" => "Đã duyệt",
            "REJECTED" => "Từ chối",
            "COMPLETED" => "Hoàn thành",
            "UNREPAIRABLE" => "Không thể sửa chữa",
            "CANCELLED" => "Đã hủy",
            _ => status
        };
    }

    private static string? LocationName(WarehouseLocation? location)
    {
        if (location == null)
        {
            return null;
        }

        var parts = new[] { location.Zone, location.Aisle, location.Rack }
                    .Where(value => !string.IsNullOrWhiteSpace(value));
        var label = string.Join(" - ", parts);
        return string.IsNullOrWhiteSpace(label) ? location.LocationName ?? location.LocationCode : label;
    }

    public async Task<RepairHistoryResult?> Read(long repairOrderId, CancellationToken ct)
    {
        var order = await db.RepairOrders
            .AsNoTracking()
            .Include(r => r.Technician)
            .Include(r => r.Instrument)
                .ThenInclude(i => i.Model)
                .ThenInclude(m => m.Brand)
            .Include(r => r.Instrument)
                .ThenInclude(i => i.Location)
            .SingleOrDefaultAsync(r => r.RepairOrderId == repairOrderId, ct);
        if (order == null)
        {
            return null;
        }

        var instrument = order.Instrument;
        var orderEvents = await new InventoryAuditItemHistory(db).ReadRepairEvents([order], ct);
        var locationIds = orderEvents
            .SelectMany(e => new[] { e.FromLocationId, e.ToLocationId })
            .Where(id => id.HasValue)
                .Select(id => id!.Value)
                .Distinct()
                .ToList();
        var locations = locationIds.Count == 0 ? new Dictionary<long, WarehouseLocation>() : await db.WarehouseLocations
            .AsNoTracking()
            .Where(l => locationIds.Contains(l.LocationId))
                .ToDictionaryAsync(l => l.LocationId, ct);
        string? Location(long? id) => id.HasValue
            ? locations.TryGetValue(id.Value, out var location) ? LocationName(location) : $"Vị trí #{id}"
            : null;
        var events = orderEvents
            .Select(e => new HistoryEvent(
            e.Id,
            e.At,
            e.Action,
            e.Actor,
            e.Reference,
                e.Note,
                Location(e.FromLocationId),
                Location(e.ToLocationId)))
                .ToList();

        var reports = await db.RepairDetails
            .AsNoTracking()
            .Where(d => d.RepairOrderId == repairOrderId)
            .OrderBy(d => d.CreatedAt)
                .ThenBy(d => d.RepairDetailId)
                .ToListAsync(ct);
        var reportIds = reports.Select(d => d.RepairDetailId).ToList();
        var parts = reportIds.Count == 0 ? new List<RepairPart>() : await db.RepairParts
            .AsNoTracking()
            .Where(p => reportIds.Contains(p.RepairDetailId))
            .ToListAsync(ct);
        // Reconciliation changes RepairPart.Quantity to actual usage. Each lot allocation
        // retains its original issued quantity, including units later returned.
        var partIds = parts.Select(p => p.RepairPartId).ToList();
        var issuedByPart = partIds.Count == 0 ? new Dictionary<long, decimal>() :
            await db.RepairMaterialAllocations
                .Where(a => partIds.Contains(a.RepairPartId))
                .GroupBy(a => a.RepairPartId)
                .Select(group => new { PartId = group.Key, Quantity = group.Sum(a => a.Quantity) })
                .ToDictionaryAsync(row => row.PartId, row => (decimal)row.Quantity, ct);
        foreach (var report in reports)
        {
            var reportParts = parts.Where(p => p.RepairDetailId == report.RepairDetailId).ToList();
            var partSummary = reportParts.Count == 0 ? "Không kèm linh kiện."
                : "Linh kiện: " + string.Join("; ", reportParts.Select(p =>
                    $"{p.PartName} × {issuedByPart.GetValueOrDefault(p.RepairPartId, p.Quantity):0.##}"));
            events.Add(new(
                $"repair-report-{report.RepairDetailId}",
                report.CreatedAt,
                report.RepairType == "MATERIAL_SUPPLEMENT" ? "Lập phiếu đề xuất bổ sung" : "Tạo báo cáo kiểm định",
                order.Technician?.FullName,
                $"Phiếu sửa chữa #{report.RepairOrderId} · Báo cáo #{report.RepairDetailId}",
                $"{report.Description}\n{partSummary}\nTrạng thái báo cáo hiện tại: {StatusLabel(report.Status)}"));
        }

        var materialLogs = await db.BusinessAuditEntries
            .AsNoTracking()
            .Where(a => a.EntityType == "RepairOrder" && a.EntityId == repairOrderId
                && (a.Action == "RepairMaterialUsage" || a.Action == "RepairMaterialSupplement"
                    || a.Action == "RepairMaterialPickOverride" || a.Action == "RepairReworkRequested"
                    || a.Action.StartsWith("RepairDeadline")))
            .ToListAsync(ct);
        var assignments = materialLogs
            .Where(a => a.Action is "RepairDeadlineReassigned" or "RepairDeadlineUnassigned" or "RepairDeadlineAssigned")
            .OrderBy(a => a.OccurredAt)
                .ThenBy(a => a.BusinessAuditEntryId)
                .ToList();
        string? TechnicianAt(DateTime? at)
        {
            var nextChange = assignments.FirstOrDefault(a => a.OccurredAt > at);
            return nextChange == null ? order.Technician?.FullName ?? order.Technician?.Username
                : string.IsNullOrWhiteSpace(nextChange.BeforeValue) ? null : nextChange.BeforeValue;
        }

        if (materialLogs.Any(a => a.Action == "RepairDeadlineCreated"))
        {
            events.RemoveAll(e => e.Id == $"repair-{repairOrderId}");
        }

        for (var i = 0; i < events.Count; i++)
        {
            var entry = events[i];
            if (entry.Id == $"repair-{repairOrderId}" || entry.Id == $"repair-start-{repairOrderId}"
                || entry.Id == $"repair-done-{repairOrderId}" || entry.Id.StartsWith("repair-report-", StringComparison.Ordinal))
            {
                events[i] = entry with
                {
                    Actor = TechnicianAt(entry.At)
                };
            }
        }
        var performerIds = materialLogs.Select(a => a.PerformedBy).Distinct().ToList();
        var performers = await db.Users
            .AsNoTracking()
            .Where(u => performerIds.Contains(u.UserId))
            .ToDictionaryAsync(u => u.UserId, u => u.FullName ?? u.Username, ct);
        foreach (var log in materialLogs)
        {
            if (log.Action == "RepairReworkRequested")
            {
                events.Add(new(
                    $"repair-rework-{log.BusinessAuditEntryId}",
                    log.OccurredAt,
                    "Owner giao yêu cầu sửa lại",
                        performers.GetValueOrDefault(log.PerformedBy) ?? "Owner",
                    $"Phiếu sửa chữa #{log.EntityId}",
                        log.AfterValue));
                continue;
            }
            if (log.Action.StartsWith("RepairDeadline", StringComparison.Ordinal))
            {
                var deadlineAction = log.Action switch
                {
                    "RepairDeadlineCreated" => "Owner phân công đơn sửa chữa",
                    "RepairDeadlineRequested" => "KTV gửi lý do quá hạn",
                    "RepairDeadlineExtended" => "Owner gia hạn đơn sửa chữa",
                    "RepairDeadlineReassigned" => "Owner giao lại đơn sửa chữa",
                    "RepairDeadlineUnassigned" => "Owner hủy phân công KTV",
                    "RepairDeadlineAssigned" => "Owner phân công KTV",
                    "RepairDeadlineCancelled" => "Owner hủy đơn sửa chữa quá hạn",
                    "RepairDeadlineOwnerCancelled" => "Owner hủy sửa chữa",
                    _ => "Cập nhật hạn sửa chữa"
                };
                events.Add(new(
                    $"repair-deadline-{log.BusinessAuditEntryId}",
                    DateTime.SpecifyKind(log.OccurredAt, DateTimeKind.Utc),
                    deadlineAction,
                        performers.GetValueOrDefault(log.PerformedBy),
                        null,
                        log.AfterValue));
                continue;
            }
            var value = JsonNode.Parse(log.AfterValue);
            var action = log.Action switch
            {
                "RepairMaterialSupplement" => "Đề xuất bổ sung linh kiện",
                "RepairMaterialPickOverride" => "Điều chỉnh thùng hoặc số lượng lấy linh kiện",
                _ => (value?["ReturnedQuantity"]?.GetValue<int>() ?? 0) > 0 ? "Hoàn linh kiện dư về kho" : "Chốt thực dùng linh kiện"
            };
            events.Add(new(
                $"repair-material-audit-{log.BusinessAuditEntryId}",
                log.OccurredAt,
                action,
                performers.GetValueOrDefault(log.PerformedBy) ?? $"User #{log.PerformedBy}",
                $"Phiếu sửa chữa #{log.EntityId}",
                    value?["Note"]?.GetValue<string>()));
        }

        // Các yêu cầu sửa lại cũ chỉ được lưu trong Notes, chưa có audit riêng.
        var auditedReworkCount = materialLogs.Count(log => log.Action == "RepairReworkRequested");
        var storedReworkReasons = Regex
            .Matches(order.Notes ?? "", @"\[Yêu cầu sửa lại\]:\s*([^\r\n]+)", RegexOptions.IgnoreCase)
            .Select(match => match.Groups[1].Value.Trim())
                .Where(reason => reason.Length > 0)
                .ToList();
        var legacyReworkCount = Math.Max(0, storedReworkReasons.Count - auditedReworkCount);
        for (var index = 0; index < legacyReworkCount; index++)
        {
            // Yêu cầu sửa lại của đợt N xảy ra sau báo cáo đợt N-1 và trước
            // báo cáo đợt N. Bản ghi cũ không có timestamp riêng, nên neo mốc
            // ngay trước báo cáo kế tiếp để giữ đúng thứ tự nghiệp vụ.
            var followingReport = reports.ElementAtOrDefault(index + 1);
            var occurredAt = followingReport?.CreatedAt.AddTicks(-1) ?? order.UpdatedAt;
            events.Add(new(
                $"repair-rework-legacy-{index + 1}",
                occurredAt,
                $"Owner giao yêu cầu sửa lại - Đợt {index + 2}",
                    "Owner",
                $"Phiếu sửa chữa #{repairOrderId}",
                    storedReworkReasons[index]));
        }

        var outboundItems = await db.OutboundOrderItems
            .AsNoTracking()
            .Include(i => i.OutboundOrder)
                .ThenInclude(o => o.Creator)
            .Include(i => i.OutboundOrder)
                .ThenInclude(o => o.AssignedStaff)
            .Where(i => i.RepairOrderId == repairOrderId)
                .ToListAsync(ct);
        var relatedOrders = outboundItems
            .GroupBy(i => i.OutboundOrderId)
            .Select(group =>
        {
            var outbound = group.First().OutboundOrder;
            return new RelatedOrder(
                outbound.OutboundOrderId,
                outbound.OrderCode,
                outbound.Status,
                outbound.OrderCode,
                    outbound.Creator?.FullName,
                    outbound.AssignedStaff?.FullName);
        })
            .ToList();
        return new(
            order.RepairOrderId,
            order.Status,
            new(
                instrument.InstrumentId,
                instrument.SerialNumber ?? instrument.InventoryNumber,
                instrument.Model?.ModelName,
                    instrument.Model?.Brand?.BrandName,
                instrument.Condition,
                    instrument.Status,
                    LocationName(instrument.Location)),
            events.OrderByDescending(e => e.At).ThenBy(e => e.Id).ToList(),
                relatedOrders,
                order.Notes);
    }

    public Task<RepairHistoryDto?> GetByRepairOrderIdAsync(
        long repairOrderId,
        CancellationToken cancellationToken = default)
    {
        return Read(repairOrderId, cancellationToken);
    }

    public Task<RepairAssignmentHistoryDto?> GetByAssignmentIdAsync(
        long repairAssignmentId,
        CancellationToken cancellationToken = default)
    {
        return ReadAssignment(repairAssignmentId, cancellationToken);
    }
}
