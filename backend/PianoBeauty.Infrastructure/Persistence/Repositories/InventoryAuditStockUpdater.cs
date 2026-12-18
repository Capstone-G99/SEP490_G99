using Microsoft.Extensions.Logging;
using PianoBeauty.Application.Features.Inventory.DTOs;
using System.Data;
using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.Infrastructure.Persistence.Repositories;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class InventoryAuditStockUpdater(PianoBeautyDbContext db)
{
    public sealed class StockConflict(string message) : Exception(message);
    public sealed record Change(
        string ItemKey,
        long? SparePartId,
        long? SparePartLotId,
        long? AccessoryId,
        long? LocationId,
            int Before,
            int After,
            string Status,
            long? InstrumentId = null,
            long? FromLocationId = null);
    private sealed record Plan(
        Change Change,
        SparePart? Part = null,
        SparePartLot? Lot = null,
        Accessory? Accessory = null);
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private static string Text(JsonObject value, string key)
    {
        return value[key]?.ToString() ?? "";
    }
    private static long? Id(JsonObject value, string key)
    {
        return long.TryParse(Text(value, key), out var id) ? id : null;
    }
    private static bool IsNotFoundStatus(string? status)
    {
        return status?.Trim().ToLowerInvariant() is "lost" or "không tìm thấy" or "bị mất";
    }
    private static IEnumerable<JsonObject> UnfoundInstruments(JsonObject task, JsonObject report)
    {
        return ((report["items"] ?? task["items"]) as JsonArray ?? new JsonArray())
            .OfType<JsonObject>()
            .Where(item => Text(item, "type") == "INSTRUMENT")
            .Where(item => report["instrumentResults"]?[Text(item, "instrumentId")] is JsonObject result
                && Text(result, "conditionStatus") is "wrong_location" or "lost"
                && Text(result["locationTrace"] as JsonObject ?? new JsonObject(), "outcome") != "found");
    }
    private static int Quantity(JsonNode? value, string label)
    {
        if (value == null || !decimal.TryParse(value.ToString(), NumberStyles.Number, CultureInfo.InvariantCulture, out var number)
            || number < 0 || number > int.MaxValue || decimal.Truncate(number) != number)
        {
            throw new StockConflict($"{label}: số lượng phải là số nguyên không âm.");
        }

        return (int)number;
    }

    public async Task<InventoryAuditStockApplication> Apply(
        JsonObject task,
        JsonObject report,
        long actorId,
        CancellationToken ct = default)
    {
        InventoryAuditStockApplication? application = null;
        await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            db.ChangeTracker.Clear();
            await using var transaction = db.Database.IsRelational()
                ? await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct) : null;
            var reportId = Text(report, "id");
            if (string.IsNullOrWhiteSpace(reportId))
            {
                throw new StockConflict("Báo cáo không có mã hợp lệ.");
            }

            application = await db.InventoryAuditStockApplications.SingleOrDefaultAsync(a => a.ReportId == reportId, ct);
            var previousChanges = application == null ? [] : JsonSerializer.Deserialize<List<Change>>(application.ChangesJson, Json) ?? [];
            if (application != null && (previousChanges.Any(change => change.InstrumentId.HasValue)
                || (!InventoryAuditInstrumentLocations.HasCompletedTrace(report) && !UnfoundInstruments(task, report).Any())))
            {
                return;
            }

            var plans = new List<Plan>();
            var targets = new HashSet<string>();
            var partial = report["isPartial"]?.GetValue<bool>() == true;
            foreach (var item in application == null ? ((report["items"] ?? task["items"]) as JsonArray ?? new JsonArray()).OfType<JsonObject>() : [])
            {
                var type = Text(item, "type");
                if (type == "INSTRUMENT")
                {
                    continue;
                }

                var accessory = type == "ACCESSORY";
                var key = (accessory ? item["accessoryId"] : item["containerId"])?.ToString() ?? Text(item, "id");
                var result = report["containerResults"]?[key] as JsonObject;
                if (partial && (result == null || !decimal.TryParse(
                    result["actualQuantity"]?.ToString(),
                    NumberStyles.Number,
                        CultureInfo.InvariantCulture,
                        out var quantity)
                    || quantity < 0 || quantity > int.MaxValue || decimal.Truncate(quantity) != quantity))
                {
                    continue;
                }

                if (result == null)
                {
                    throw new StockConflict($"Chưa có kết quả kiểm kê cho {key}.");
                }

                var expected = Quantity(item["expectedQuantity"] ?? item["stockQuantity"], key);
                var actual = Quantity(result["actualQuantity"], key);
                var status = Text(result, "status");
                var valid = status switch
                {
                    "good" => actual == expected,
                    "shortage" => actual < expected && (accessory || actual > 0),
                    "surplus" => actual > expected,
                    "lost" => !accessory && actual == 0,
                    "damaged_box" or "damaged" => !accessory && actual > 0,
                    _ => false
                };
                if (!valid)
                {
                    if (partial)
                    {
                        continue;
                    }

                    throw new StockConflict($"Tình trạng và số lượng của {key} không phù hợp. Cần kiểm kê lại.");
                }
                var locationId = Id(item, "locationId");
                if (accessory)
                {
                    var accessoryId = Id(item, "accessoryId");
                    var stock = await db.Accessories.SingleOrDefaultAsync(a => a.AccessoryId == accessoryId, ct);
                    if (stock == null || stock.LocationId != locationId || stock.StockQuantity != expected)
                    {
                        throw new StockConflict($"Phụ kiện {key} đã thay đổi vị trí hoặc số tồn sau khi lập phiếu. Cần kiểm kê lại.");
                    }

                    if (!targets.Add($"accessory:{stock.AccessoryId}"))
                    {
                        throw new StockConflict($"Trùng dòng phụ kiện {key}.");
                    }

                    plans.Add(new(new(
                        InventoryAuditItemHistory.Key(item),
                        null,
                        null,
                        stock.AccessoryId,
                        locationId,
                        expected,
                        actual,
                        status), Accessory: stock));
                    continue;
                }

                SparePartLot? lot = null;
                if (key.StartsWith("LOT-") && long.TryParse(key[4..], out var lotId))
                {
                    lot = await db.SparePartLots
                        .Include(l => l.SparePart)
                        .SingleOrDefaultAsync(l => l.SparePartLotId == lotId, ct);
                }
                else if (key.StartsWith("ENTRY-") && long.TryParse(key[6..], out var entryId))
                {
                    var matches = await db.SparePartLots
                        .Include(l => l.SparePart)
                        .Where(l => l.ReceivingQuantityEntryId == entryId)
                        .ToListAsync(ct);
                    if (matches.Count == 1)
                    {
                        lot = matches[0];
                    }
                }
                else if (Id(item, "sparePartId") is long partId)
                {
                    var code = Text(item, "containerCode");
                    var matches = await db.SparePartLots
                        .Include(l => l.SparePart)
                        .Where(l => l.SparePartId == partId && l.LocationId == locationId && l.ContainerName == code)
                            .ToListAsync(ct);
                    if (matches.Count == 1)
                    {
                        lot = matches[0];
                    }
                }
                if (lot != null)
                {
                    if (lot.SparePart == null || lot.LocationId != locationId || lot.RemainingQuantity != expected
                        || (Id(item, "sparePartId") is long assignedPartId && assignedPartId != lot.SparePartId)
                        || (Id(item, "lotRevision") is long revision && revision != lot.Revision))
                    {
                        throw new StockConflict($"Thùng {key} đã thay đổi sau khi lập phiếu. Cần kiểm kê lại.");
                    }

                    if (!targets.Add($"lot:{lot.SparePartLotId}"))
                    {
                        throw new StockConflict($"Trùng dòng thùng {key}.");
                    }

                    plans.Add(new(
                        new(
                        InventoryAuditItemHistory.Key(item),
                        lot.SparePartId,
                        lot.SparePartLotId,
                        null,
                        locationId,
                        expected,
                        actual,
                        status),
                        lot.SparePart,
                        lot));
                }
                else
                {
                    // Only explicit untracked-stock snapshots may adjust a part without a lot.
                    var partId = Id(item, "sparePartId");
                    if (partId == null || key != $"SP-{partId}-{locationId}")
                    {
                        throw new StockConflict($"Không xác định được thùng {key}; không cập nhật tồn theo phỏng đoán.");
                    }

                    var part = await db.SpareParts.SingleOrDefaultAsync(p => p.SparePartId == partId, ct);
                    var tracked = await db.SparePartLots
                        .Where(l => l.SparePartId == partId)
                        .SumAsync(l => l.RemainingQuantity, ct);
                    if (part == null || part.LocationId != locationId || part.StockQuantity - tracked != expected)
                    {
                        throw new StockConflict($"Tồn linh kiện {key} đã thay đổi. Cần kiểm kê lại.");
                    }

                    if (!targets.Add($"part:{partId}"))
                    {
                        throw new StockConflict($"Trùng dòng linh kiện {key}.");
                    }

                    plans.Add(new(new(InventoryAuditItemHistory.Key(item), partId, null, null, locationId, expected, actual, status), part));
                }
            }

            var partTotals = plans
                .Where(p => p.Part != null)
                .GroupBy(p => p.Part!.SparePartId)
                .Select(group => new
                {
                    Part = group.First().Part!,
                    After = (long)group.First().Part!.StockQuantity
                    + group.Sum(p => (long)p.Change.After - p.Change.Before)
                })
                    .ToList();
            foreach (var total in partTotals)
            {
                if (total.After < 0 || total.After > int.MaxValue)
                {
                    throw new StockConflict("Tổng tồn linh kiện không hợp lệ. Cần đối chiếu lại.");
                }
            }

            var locationMoves = await new InventoryAuditInstrumentLocations(db).Plan(task, report, application?.AppliedAt, ct);

            // A confirmed destination from another trace takes precedence over absence at the original slot.
            var plannedInstrumentIds = locationMoves.Select(move => move.Instrument.InstrumentId).ToHashSet();
            var legacyUnfoundItems = UnfoundInstruments(task, report)
                .Where(item => Id(item, "instrumentId") is long id && !plannedInstrumentIds.Contains(id))
                .ToList();
            if (legacyUnfoundItems.Count > 0)
            {
                var legacyIds = legacyUnfoundItems.Select(item => Id(item, "instrumentId")!.Value).ToList();
                // An older approved report must not clear a slot that was assigned again later.
                var since = application?.AppliedAt;
                if (DateTime.TryParse(Text(report, "submittedAt"), CultureInfo.InvariantCulture,
                    DateTimeStyles.AdjustToUniversal | DateTimeStyles.AssumeUniversal, out var submittedAt))
                {
                    since = submittedAt;
                }

                if (since.HasValue && await db.InventoryTransactions.AnyAsync(entry =>
                    legacyIds.Contains(entry.InstrumentId) && entry.TransactionDate > since.Value
                    && (entry.FromLocationId != null || entry.ToLocationId != null), ct))
                {
                    throw new StockConflict("Đàn đã di chuyển sau khi kiểm kê. Cần kiểm kê lại trước khi cập nhật vị trí.");
                }

                var instruments = await db.Instruments
                    .Where(instrument => legacyIds.Contains(instrument.InstrumentId))
                    .ToDictionaryAsync(instrument => instrument.InstrumentId, ct);
                var holds = await new WarehouseLocationRepository(db).GetInstrumentHoldsAsync(ct);
                foreach (var item in legacyUnfoundItems)
                {
                    var instrumentId = Id(item, "instrumentId")!.Value;
                    var expectedLocationId = Id(item, "locationId");
                    if (!instruments.TryGetValue(instrumentId, out var instrument)
                        || instrument.LocationId != expectedLocationId
                        || instrument.Status is "Sold" or "Scrapped")
                    {
                        throw new StockConflict("Đàn đã thay đổi vị trí hoặc trạng thái sau khi kiểm kê. Cần kiểm kê lại.");
                    }

                    if (holds.Values.Any(hold => hold.InstrumentId == instrumentId)
                                            || expectedLocationId.HasValue && holds.ContainsKey(expectedLocationId.Value))
                    {
                        throw new StockConflict("Đàn hoặc vị trí đang được giữ chỗ cho sửa chữa/soạn hàng. Cần kiểm kê lại.");
                    }

                    var result = report["instrumentResults"]![Text(item, "instrumentId")]!.AsObject();
                    var markLost = Text(result, "conditionStatus") == "lost";
                    locationMoves.Add(new InventoryAuditInstrumentLocations.Move(instrument, expectedLocationId, null, markLost));
                }
            }

            var now = DateTime.UtcNow;
            foreach (var plan in plans)
            {
                if (plan.Lot != null && plan.Change.After != plan.Change.Before)
                {
                    plan.Lot.RemainingQuantity = plan.Change.After;
                    plan.Lot.Revision++;
                }
                if (plan.Accessory != null && plan.Change.After != plan.Change.Before)
                {
                    plan.Accessory.StockQuantity = plan.Change.After;
                    plan.Accessory.UpdatedAt = now;
                }
            }
            foreach (var total in partTotals)
            {
                total.Part.StockQuantity = (int)total.After;
                total.Part.UpdatedAt = now;
            }
            foreach (var move in locationMoves)
            {
                move.Instrument.LocationId = move.To;
                if (!move.To.HasValue && move.MarkLost)
                {
                    move.Instrument.Status = "Lost";
                }
                else if (move.To.HasValue && IsNotFoundStatus(move.Instrument.Status))
                {
                    move.Instrument.Status = "Available";
                }

                move.Instrument.UpdatedAt = now;
                // Việc đối chiếu được thực hiện và gửi bởi nhân viên được giao;
                // Owner chỉ phê duyệt áp dụng kết quả vào kho.
                var checkedBy = Id(report, "submittedById") ?? Id(task, "staffId") ?? actorId;
                db.InventoryTransactions.Add(new InventoryTransaction
                {
                    InstrumentId = move.Instrument.InstrumentId,
                    TransactionType = move.To.HasValue ? "AuditLocationCorrection" : "AuditLocationUnconfirmed",
                    FromLocationId = move.From,
                    ToLocationId = move.To,
                    ReferenceType = "InventoryAudit",
                    PerformedBy = checkedBy,
                    TransactionDate = now,
                    Notes = $"Đối chiếu vị trí theo nhiệm vụ {Text(task, "id")}, báo cáo {reportId}. "
                        + (move.To.HasValue ? "Cập nhật vị trí thực tế đã được Owner phê duyệt." : "Chưa tìm thấy đàn sau đối chiếu; chưa xác định vị trí, không xác nhận mất đàn.")
                });
            }
            var changes = previousChanges
                .Concat(plans.Select(p => p.Change))
                .Concat(locationMoves.Select(move =>
                new Change(
                    $"INSTRUMENT:{move.Instrument.InstrumentId}",
                    null,
                    null,
                    null,
                    move.To,
                    1,
                    move.To.HasValue ? 1 : 0,
                    move.To.HasValue ? "location_corrected" : "location_unconfirmed",
                        move.Instrument.InstrumentId,
                        move.From)))
                        .ToList();
            if (application == null)
            {
                application = new()
                {
                    ReportId = reportId,
                    TaskId = Text(task, "id"),
                    AppliedBy = actorId,
                    AppliedAt = now
                };
                db.InventoryAuditStockApplications.Add(application);
            }
            application.ChangesJson = JsonSerializer.Serialize(changes, Json);
            await db.SaveChangesAsync(ct);
            if (transaction != null)
            {
                await transaction.CommitAsync(ct);
            }
        });
        return application!;
    }

    public static void Stamp(
        JsonObject task,
        JsonObject report,
        InventoryAuditStockApplication application)
    {
        task["stockAppliedAt"] = application.AppliedAt.ToString("O");
        task["stockApplicationError"] = null;
        task["stockChanges"] = JsonNode.Parse(application.ChangesJson);
        report["stockAppliedAt"] = application.AppliedAt.ToString("O");
        report["stockChanges"] = JsonNode.Parse(application.ChangesJson);
    }

    public async Task ReconcileApproved(InventoryAuditStore store, ILogger logger)
    {
        await store.Access(async state =>
        {
            foreach (var task in state.Tasks.Where(t => Text(t, "status") is "approved" or "completed"))
            {
                var report = state.Reports.SingleOrDefault(r => Text(r, "taskId") == Text(task, "id"));
                if (report == null)
                {
                    continue;
                }

                var reviewerId = (task["history"] as JsonArray)?.OfType<JsonObject>().LastOrDefault(e => Text(e, "action") == "approved")?["actorId"];
                var ownerId = long.TryParse(reviewerId?.ToString(), out var reviewer) ? reviewer : Id(task, "createdById");
                if (ownerId == null)
                {
                    continue;
                }

                try
                {
                    Stamp(task, report, await Apply(task, report, ownerId.Value));
                }
                catch (StockConflict conflict)
                {
                    task["stockApplicationError"] = conflict.Message;
                    logger.LogWarning("Audit stock reconciliation skipped for {TaskId}: {Reason}", Text(task, "id"), conflict.Message);
                }
            }
            return true;
        }, true);
    }
}
