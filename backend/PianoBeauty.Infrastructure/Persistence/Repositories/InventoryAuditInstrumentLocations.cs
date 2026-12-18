using PianoBeauty.Application.Features.Inventory.DTOs;
using System.Globalization;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.Infrastructure.Persistence.Repositories;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

/// <summary>Plan the whole observed permutation before changing any location.</summary>
public sealed class InventoryAuditInstrumentLocations(PianoBeautyDbContext db)
{
    public sealed record Move(
        Instrument Instrument,
        long? From,
        long? To,
        bool MarkLost = false);
    private static string Text(JsonObject item, string key)
    {
        return item[key]?.ToString() ?? "";
    }
    private static long? Id(JsonObject item, string key)
    {
        return long.TryParse(Text(item, key), out var id) && id > 0 ? id : null;
    }
    private static bool IsNotFoundStatus(string? status)
    {
        return status?.Trim().ToLowerInvariant() is "lost" or "không tìm thấy" or "bị mất";
    }
    public static bool HasCompletedTrace(JsonObject report)
    {
        return (report["instrumentResults"] as JsonObject)?.Any(pair =>
        pair.Value?["locationTrace"] is JsonObject trace && trace["enabled"]?.ToString() == "true"
        && Text(trace, "outcome") is "found" or "not_found" or "replacement_found") == true;
    }

    public async Task<List<Move>> Plan(
        JsonObject task,
        JsonObject report,
        DateTime? previouslyAppliedAt,
        CancellationToken ct)
    {
        if (!HasCompletedTrace(report))
        {
            return [];
        }

        var items = ((report["items"] ?? task["items"]) as JsonArray ?? new JsonArray())
            .OfType<JsonObject>()
                    .Where(item => Text(item, "type") == "INSTRUMENT")
                        .ToList();
        var traced = items
            .Where(item => report["instrumentResults"]?[Text(item, "instrumentId")]?["locationTrace"] is JsonObject trace
            && trace["enabled"]?.ToString() == "true" && Text(trace, "outcome") is "found" or "not_found" or "replacement_found")
                .ToList();
        if (traced.Count == 0)
        {
            return [];
        }

        var tracedResults = new JsonObject();
        var locationIds = new HashSet<long>();
        foreach (var item in traced)
        {
            var key = Text(item, "instrumentId");
            tracedResults[key] = report["instrumentResults"]![key]!.DeepClone();
            if (Id(item, "locationId") is long origin)
            {
                locationIds.Add(origin);
            }

            foreach (var step in (tracedResults[key]?["locationTrace"]?["steps"] as JsonArray ?? []).OfType<JsonObject>())
            {
                if (Id(step, "locationId") is long current)
                {
                    locationIds.Add(current);
                }

                if (Id(step, "expectedLocationId") is long expected)
                {
                    locationIds.Add(expected);
                }
            }
        }
        var repository = new WarehouseLocationRepository(db);
        // Use the same destination locks as receiving/transfers, in a stable order.
        foreach (var id in locationIds.Order())
        {
            var location = await repository.GetByIdForUpdateAsync(id, ct);
            if (location == null || !location.IsActive || location.LocationType != "INSTRUMENT")
            {
                throw new InventoryAuditStockUpdater.StockConflict("Vị trí trong chuỗi đối chiếu đã thay đổi hoặc ngừng hoạt động. Cần kiểm kê lại.");
            }
        }
        JsonObject normalized;
        try
        {
            normalized = await new InventoryAuditLocationTrace(db).Normalize(
                new JsonObject
            {
                ["items"] = new JsonArray(traced.Select(item => (JsonNode)item.DeepClone()).ToArray())
            },
                new JsonObject { ["instrumentResults"] = tracedResults },
                true,
                ct);
        }
        catch (InventoryAuditLocationTrace.TraceConflict conflict)
        {
            throw new InventoryAuditStockUpdater.StockConflict(conflict.Message);
        }

        var destinations = new Dictionary<long, long?>();
        var observedAt = new Dictionary<long, long?>();
        void Observe(long location, long? instrument)
        {
            if (observedAt.TryGetValue(location, out var prior) && prior != instrument)
            {
                throw new InventoryAuditStockUpdater.StockConflict("Các chuỗi đối chiếu ghi nhận kết quả khác nhau tại cùng một ô. Cần kiểm kê lại.");
            }

            observedAt[location] = instrument;
            if (instrument is long id)
            {
                if (destinations.TryGetValue(id, out var destination) && destination.HasValue && destination != location)
                {
                    throw new InventoryAuditStockUpdater.StockConflict("Một đàn được ghi nhận tại nhiều vị trí khác nhau. Cần kiểm kê lại.");
                }

                destinations[id] = location;
            }
        }
        var sourceLocations = new Dictionary<long, long?>();
        void ExpectSource(long id, long? location)
        {
            if (sourceLocations.TryGetValue(id, out var prior) && prior != location)
            {
                throw new InventoryAuditStockUpdater.StockConflict("Vị trí gốc của đàn không khớp giữa phiếu giao và kết quả đối chiếu. Cần kiểm kê lại.");
            }

            sourceLocations[id] = location;
        }
        foreach (var item in traced)
        {
            var root = Id(item, "instrumentId")!.Value;
            var key = Text(item, "instrumentId");
            ExpectSource(root, Id(item, "locationId"));
            var saved = report["instrumentResults"]![key]!["locationTrace"]!;
            var canonical = normalized["instrumentResults"]![key]!["locationTrace"]!;
            if (saved["outcome"]?.ToString() != canonical["outcome"]?.ToString())
            {
                throw new InventoryAuditStockUpdater.StockConflict("Kết quả đối chiếu không còn khớp với hồ sơ. Cần kiểm kê lại.");
            }

            var steps = canonical["steps"]!.AsArray();
            for (var index = 0; index < steps.Count; index++)
            {
                var step = steps[index]!.AsObject();
                var observed = Id(step, "observedInstrumentId");
                Observe(Id(step, "locationId")!.Value, observed);
                if (observed is not long id)
                {
                    continue;
                }

                var original = saved["steps"]![index]!.AsObject();
                if (Id(original, "expectedLocationId") != Id(step, "expectedLocationId"))
                {
                    throw new InventoryAuditStockUpdater.StockConflict("Vị trí đàn đã thay đổi sau khi gửi kết quả. Cần kiểm kê lại.");
                }

                ExpectSource(id, Id(step, "expectedLocationId"));
            }
            // No destination is invented for an unfound piano. Clear its stale
            // slot when the observed chain proves that slot belongs to another piano.
            if (Text(canonical.AsObject(), "outcome") is "not_found" or "replacement_found")
            {
                if (destinations.TryGetValue(root, out var observedDestination) && observedDestination.HasValue)
                {
                    // The piano was absent from its original cell but a separate
                    // trace has already confirmed its new cell in this stocktake.
                    // Keep that physical destination instead of clearing it.
                }
                else
                {
                    destinations[root] = null;
                }
            }
        }
        var ids = destinations.Keys.ToList();
        var instruments = await db.Instruments
            .Where(i => ids.Contains(i.InstrumentId))
            .ToDictionaryAsync(i => i.InstrumentId, ct);
        foreach (var id in ids)
        {
            if (!instruments.TryGetValue(id, out var piano) || piano.LocationId != sourceLocations[id]
                        || piano.Status is "Sold" or "Scrapped"
                        || IsNotFoundStatus(piano.Status) && !destinations[id].HasValue)
            {
                throw new InventoryAuditStockUpdater.StockConflict("Đàn đã thay đổi vị trí hoặc trạng thái sau khi kiểm kê. Cần kiểm kê lại.");
            }
        }

        var since = previouslyAppliedAt;
        if (since == null && DateTime.TryParse(
            Text(report, "submittedAt"),
            CultureInfo.InvariantCulture,
            DateTimeStyles.AdjustToUniversal | DateTimeStyles.AssumeUniversal,
                out var submitted))
        {
            since = submitted;
        }

        if (since != null && await db.InventoryTransactions.AnyAsync(t => ids.Contains(t.InstrumentId) && t.TransactionDate > since.Value
                    && (t.FromLocationId != null || t.ToLocationId != null), ct))
        {
            throw new InventoryAuditStockUpdater.StockConflict("Có lịch sử di chuyển đàn sau lần kiểm kê này. Cần kiểm kê lại trước khi cập nhật vị trí.");
        }

        foreach (var item in items)
        {
            if (Id(item, "instrumentId") is not long id || !destinations.TryGetValue(id, out var destination))
            {
                continue;
            }

            var status = report["instrumentResults"]?[Text(item, "instrumentId")]?["conditionStatus"]?.ToString();
            if (status is "normal" or "damaged" && destination != Id(item, "locationId"))
            {
                throw new InventoryAuditStockUpdater.StockConflict("Kết quả Đúng vị trí và chuỗi đối chiếu của cùng một đàn không khớp. Cần kiểm kê lại.");
            }
        }
        var holds = await repository.GetInstrumentHoldsAsync(ct);
        if (holds.Values.Any(hold => ids.Contains(hold.InstrumentId)) || locationIds.Any(id => holds.ContainsKey(id)))
        {
            throw new InventoryAuditStockUpdater.StockConflict("Chuỗi đối chiếu có đàn hoặc vị trí đang giữ chỗ cho sửa chữa/soạn hàng. Cần kiểm kê lại.");
        }

        var occupied = await db.Instruments
            .Where(i => i.LocationId.HasValue && locationIds.Contains(i.LocationId.Value)
                    && !ids.Contains(i.InstrumentId))
                        .AnyAsync(ct);
        var receiving = await db.ReceivingInstruments.AnyAsync(i => i.LocationId.HasValue && locationIds.Contains(i.LocationId.Value)
            && !i.MaterialisedInstrumentId.HasValue && i.ReceivingRecord.Status != "Cancelled", ct);
        if (occupied || receiving)
        {
            throw new InventoryAuditStockUpdater.StockConflict("Một ô đối chiếu đang có đàn khác hoặc đã được chọn để nhập kho. Cần kiểm kê lại.");
        }

        return ids
            .Where(id => instruments[id].LocationId != destinations[id])
                    .Select(id => new Move(
                        instruments[id],
                        instruments[id].LocationId,
                        destinations[id],
                        items.Any(item => Id(item, "instrumentId") == id
                            && (report["instrumentResults"]?[Text(item, "instrumentId")]?["conditionStatus"]?.ToString() == "lost"
                                || report["instrumentResults"]?[Text(item, "instrumentId")]?["locationTrace"]?["outcome"]?.ToString()
                                    == "replacement_found"))))
                    .ToList();
    }
}
