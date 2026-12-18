using PianoBeauty.Application.Features.Inventory.DTOs;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

/// <summary>Read existing source records without inferring movements from current stock.</summary>
public sealed class InventoryAuditItemHistory(PianoBeautyDbContext db)
{
    private static string Text(JsonObject item, string key)
    {
        return item[key]?.ToString() ?? "";
    }
    private static long? Id(JsonObject item, string key)
    {
        return long.TryParse(Text(item, key), out var id) ? id : null;
    }
    public static string Key(JsonObject item)
    {
        return Text(item, "type") switch
        {
            "INSTRUMENT" => "INSTRUMENT:" + (item["instrumentId"] ?? item["id"]),
            "ACCESSORY" => "ACCESSORY:" + (item["accessoryId"] ?? item["id"]),
            _ => "CONTAINER:" + (item["containerId"] ?? item["id"])
        };
    }
    public sealed record Entry(
        string Id,
        DateTime? At,
        string Action,
        string? Actor,
        string? Reference,
        string? Note = null,
            decimal? Quantity = null,
            long? FromLocationId = null,
            long? ToLocationId = null);
    public sealed record Result(List<Entry> Events, string? Notes, string? Limitation);

    internal async Task<List<Entry>> ReadRepairEvents(IReadOnlyList<RepairOrder> repairs, CancellationToken ct)
    {
        if (repairs.Count == 0)
        {
            return [];
        }

        var events = new List<Entry>();
        var repairIds = repairs.Select(r => r.RepairOrderId).ToList();
        var missingReports = await db.BusinessAuditEntries
            .AsNoTracking()
            .Where(a => a.EntityType == "RepairOrder" && repairIds.Contains(a.EntityId) && a.Action == "NOT_FOUND")
            .ToListAsync(ct);
        var reporterIds = missingReports.Select(a => a.PerformedBy).Distinct().ToList();
        var reporters = reporterIds.Count == 0 ? new Dictionary<long, User>() : await db.Users
            .AsNoTracking()
            .Where(u => reporterIds.Contains(u.UserId))
            .ToDictionaryAsync(u => u.UserId, ct);
        foreach (var report in missingReports)
        {
            long? reportedLocationId = null;
            try
            {
                reportedLocationId = JsonNode.Parse(report.AfterValue)?["locationId"]?.GetValue<long>();
            }
            catch (System.Text.Json.JsonException) { }
            events.Add(new(
                $"repair-not-found-audit-{report.BusinessAuditEntryId}",
                report.OccurredAt,
                "Kỹ thuật viên báo không tìm thấy đàn",
                reporters.TryGetValue(report.PerformedBy, out var reporter) ? reporter.FullName : $"Người dùng #{report.PerformedBy}",
                $"Phiếu sửa chữa #{report.EntityId}",
                    "Vị trí trong hồ sơ tại thời điểm báo không tìm thấy. Chưa xác nhận mất kho.",
                FromLocationId: reportedLocationId));
        }
        foreach (var repair in repairs)
        {
            events.Add(new(
                $"repair-{repair.RepairOrderId}",
                repair.CreatedAt,
                "Giao sửa chữa",
                repair.Technician?.FullName,
                $"Phiếu sửa chữa #{repair.RepairOrderId}",
                    repair.Notes));
            if (repair.StartDate != null)
            {
                events.Add(new(
                    $"repair-start-{repair.RepairOrderId}",
                    repair.StartDate,
                "Bắt đầu sửa chữa",
                    repair.Technician?.FullName,
                    $"Phiếu sửa chữa #{repair.RepairOrderId}"));
            }

            if (repair.Status == "COMPLETED" && repair.CompletionDate != null)
            {
                events.Add(new(
                    $"repair-done-{repair.RepairOrderId}",
                    repair.CompletionDate,
                            "Hoàn thành sửa chữa",
                                repair.Technician?.FullName,
                                $"Phiếu sửa chữa #{repair.RepairOrderId}",
                                repair.Notes));
            }

            if (repair.Status == "NOT_FOUND" && !missingReports.Any(r => r.EntityId == repair.RepairOrderId))
            {
                events.Add(new(
                    $"repair-not-found-{repair.RepairOrderId}",
                    repair.UpdatedAt,
                            "Kỹ thuật viên báo không tìm thấy đàn",
                                repair.Technician?.FullName,
                            $"Phiếu sửa chữa #{repair.RepairOrderId}",
                                "Thời điểm cập nhật gần nhất của báo cáo không tìm thấy. Chưa xác nhận mất kho."));
            }
        }
        return events;
    }

    public async Task<Result> Read(JsonObject item, CancellationToken ct)
    {
        var events = new List<Entry>();
        string? notes = null, limitation = null;
        if (Text(item, "type") == "INSTRUMENT" && Id(item, "instrumentId") is long instrumentId)
        {
            var instrument = await db.Instruments
                .AsNoTracking()
                .SingleOrDefaultAsync(i => i.InstrumentId == instrumentId, ct);
            notes = instrument?.Notes;
            var movements = await db.InventoryTransactions
                .AsNoTracking()
                .Include(t => t.PerformedByUser)
                .Where(t => t.InstrumentId == instrumentId)
                    .ToListAsync(ct);
            foreach (var movement in movements)
            {
                events.Add(new(
                    $"movement-{movement.InventoryTransactionId}",
                    movement.TransactionDate,
                    movement.TransactionType,
                                movement.PerformedByUser?.FullName ?? $"Người dùng #{movement.PerformedBy}",
                                movement.ReferenceType == "InventoryAudit" ? "Đối chiếu sau kiểm kê" : $"{movement.ReferenceType} #{movement.ReferenceId}",
                                movement.Notes,
                                    1,
                                    movement.FromLocationId,
                                    movement.ToLocationId));
            }

            var repairs = await db.RepairOrders
                .AsNoTracking()
                .Include(r => r.Technician)
                            .Where(r => r.InstrumentId == instrumentId)
                                .ToListAsync(ct);
            events.AddRange(await ReadRepairEvents(repairs, ct));
            var inspections = await db.Inspections
                .AsNoTracking()
                .Include(i => i.Inspector)
                .Where(i => i.InstrumentId == instrumentId)
                    .ToListAsync(ct);
            foreach (var inspection in inspections)
            {
                events.Add(new(
                    $"inspection-{inspection.InspectionId}",
                    inspection.InspectionDate,
                    "Kiểm tra kỹ thuật",
                                inspection.Inspector?.FullName,
                                    $"Phiếu kiểm tra #{inspection.InspectionId}",
                                    $"{inspection.Result}. {inspection.Notes}"));
            }
        }
        else if (Text(item, "type") == "ACCESSORY" && Id(item, "accessoryId") is long accessoryId)
        {
            var accessory = await db.Accessories
                .AsNoTracking()
                .SingleOrDefaultAsync(a => a.AccessoryId == accessoryId, ct);
            if (accessory != null)
            {
                events.Add(new(
                    $"accessory-{accessoryId}",
                    accessory.CreatedAt,
                    "Tạo hồ sơ phụ kiện",
                    null,
                    accessory.AccessoryCode));
                notes = accessory.Notes;
            }
            limitation = "Phụ kiện hiện chưa có nhật ký nhập/xuất hoặc di chuyển riêng. Hiển thị hồ sơ, ghi chú và các lần kiểm kê đã lưu; không suy đoán giao dịch từ số tồn hiện tại.";
        }
        else
        {
            var containerId = Text(item, "containerId");
            var lotId = containerId.StartsWith("LOT-") && long.TryParse(containerId[4..], out var lot) ? lot : (long?)null;
            var entryId = containerId.StartsWith("ENTRY-") && long.TryParse(containerId[6..], out var entry) ? entry : (long?)null;
            var partId = Id(item, "sparePartId");
            var boxCode = Text(item, "containerCode");
            var query = db.SparePartLots.AsNoTracking().AsQueryable();
            if (lotId != null)
            {
                query = query.Where(l => l.SparePartLotId == lotId);
            }
            else if (entryId != null)
            {
                query = query.Where(l => l.ReceivingQuantityEntryId == entryId);
            }
            else
            {
                query = query.Where(l => l.SparePartId == partId && l.ContainerName == boxCode);
            }

            var lots = await query.ToListAsync(ct);
            var entryIds = lots
                .Where(l => l.ReceivingQuantityEntryId.HasValue)
                .Select(l => l.ReceivingQuantityEntryId!.Value)
                .ToList();
            if (entryId.HasValue)
            {
                entryIds.Add(entryId.Value);
            }

            var receipts = await db.ReceivingQuantityEntries
                .AsNoTracking()
                .Include(e => e.CreatedByUser)
                .Include(e => e.ReceivingRecord)
                            .Where(e => entryIds.Contains(e.ReceivingQuantityEntryId))
                                .ToListAsync(ct);
            foreach (var receipt in receipts)
            {
                events.Add(new(
                    $"receiving-{receipt.ReceivingQuantityEntryId}",
                    receipt.ReceivedAt,
                    "Nhập kho",
                                receipt.CreatedByUser?.FullName,
                                    receipt.ReceivingRecord?.ReceivingCode,
                                    receipt.Notes,
                                    receipt.Quantity,
                                    ToLocationId: receipt.LocationId));
            }

            foreach (var receivedLot in lots.Where(l => l.ReceivingQuantityEntryId == null))
            {
                events.Add(new(
                    $"lot-{receivedLot.SparePartLotId}",
                    receivedLot.ReceivedAt,
                    "Nhập thùng linh kiện",
                    null,
                                receivedLot.ContainerName,
                                    Quantity: receivedLot.ReceivedQuantity,
                                    ToLocationId: receivedLot.LocationId));
            }

            var lotIds = lots.Select(l => l.SparePartLotId).ToList();
            var allocations = await db.RepairMaterialAllocations
                .AsNoTracking()
                .Include(a => a.RepairPart)
                    .ThenInclude(p => p.RepairDetail)
                    .ThenInclude(d => d.RepairOrder)
                .Where(a => a.SparePartLotId.HasValue && lotIds.Contains(a.SparePartLotId.Value))
                    .ToListAsync(ct);
            foreach (var allocation in allocations)
            {
                var repair = allocation.RepairPart.RepairDetail.RepairOrder;
                events.Add(new(
                    $"material-{allocation.RepairMaterialAllocationId}",
                    repair.MaterialsIssuedAt,
                    "Cấp linh kiện sửa chữa",
                    repair.MaterialsIssuedBy.HasValue ? $"Người dùng #{repair.MaterialsIssuedBy}" : null,
                    $"Phiếu sửa chữa #{repair.RepairOrderId}",
                        allocation.RepairPart.Notes,
                        allocation.Quantity));
                if (allocation.ReturnedQuantity > 0)
                {
                    events.Add(new(
                        $"return-{allocation.RepairMaterialAllocationId}",
                        repair.CompletionDate,
                        "Hoàn trả linh kiện",
                                        null,
                                            $"Phiếu sửa chữa #{repair.RepairOrderId}",
                                            Quantity: allocation.ReturnedQuantity));
                }
            }
            if (partId.HasValue)
            {
                notes = (await db.SpareParts
                    .AsNoTracking()
                    .SingleOrDefaultAsync(p => p.SparePartId == partId, ct))?.Description;
            }

            limitation = "Lịch sử nhập/cấp/hoàn trả được đối chiếu theo đúng thùng hoặc lô. Giao dịch cũ không có liên kết thùng và di chuyển chưa ghi nhật ký có thể không xuất hiện.";
        }
        return new(events.OrderByDescending(e => e.At).ThenBy(e => e.Id).ToList(), notes, limitation);
    }
}
