using PianoBeauty.Application.Features.Inventory.DTOs;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class InventoryAuditLocationTrace(PianoBeautyDbContext db)
{
    public sealed class TraceConflict(string message) : Exception(message);
    private static string Text(JsonObject value, string key)
    {
        return value[key]?.ToString() ?? "";
    }
    private static long? Id(JsonObject value, string key)
    {
        return long.TryParse(Text(value, key), out var id) && id > 0 ? id : null;
    }
    private static bool Enabled(JsonObject trace)
    {
        return trace["enabled"] is JsonValue value && value.TryGetValue<bool>(out var enabled) && enabled;
    }
    private static bool IsNotFoundStatus(string? status)
    {
        return status?.Trim().ToLowerInvariant() is "lost" or "không tìm thấy" or "bị mất";
    }
    private static string Label(WarehouseLocation? location)
    {
        return location is null ? "Chưa có vị trí lưu kho"
        : string.Join(" › ", new[] { location.Zone, location.Aisle, string.IsNullOrWhiteSpace(location.Rack) ? null
            : location.Rack.StartsWith("Ô ", StringComparison.OrdinalIgnoreCase) ? location.Rack : "Ô " + location.Rack }.Where(v => !string.IsNullOrWhiteSpace(v)))
            is { Length: > 0 } label ? label : location.LocationName ?? "Vị trí chưa có tên";
    }

    public async Task<JsonObject> Normalize(
        JsonObject task,
        JsonObject input,
        bool requireComplete,
        CancellationToken ct = default)
    {
        var result = (JsonObject)input.DeepClone();
        if (result["instrumentResults"] is not JsonObject results)
        {
            return result;
        }

        var items = (task["items"] as JsonArray ?? new JsonArray())
            .OfType<JsonObject>()
                    .Where(item => Text(item, "type") == "INSTRUMENT")
                        .ToList();
        var itemsById = items
            .Where(item => Id(item, "instrumentId") is not null)
            .ToDictionary(item => Id(item, "instrumentId")!.Value);
        foreach (var item in items)
        {
            if (results[Text(item, "instrumentId")] is JsonObject entry
                        && (entry["locationTrace"] is not JsonObject trace || !Enabled(trace)))
            {
                entry.Remove("locationTrace");
            }
        }

        // A later observation can prove that a piano previously marked normal
        // is actually in a different audited cell. Reconcile the old cell before
        // validating completeness so both the report and approval plan agree.
        var observedLocations = new Dictionary<long, long>();
        var displacedInstruments = new Dictionary<long, (long SourceLocation, string RootKey, int StepIndex)>();
        foreach (var (rootKey, entryNode) in results)
        {
            if (entryNode is not JsonObject entry || entry["locationTrace"] is not JsonObject trace || !Enabled(trace)
                || trace["steps"] is not JsonArray steps)
            {
                continue;
            }

            foreach (var (index, stepNode) in steps.Select((node, index) => (index, node)))
            {
                if (stepNode is not JsonObject step || Text(step, "observation") != "instrument"
                    || Id(step, "observedInstrumentId") is not long observedId || Id(step, "locationId") is not long observedLocation)
                {
                    continue;
                }

                if (observedLocations.TryGetValue(observedId, out var priorLocation) && priorLocation != observedLocation)
                {
                    throw new TraceConflict("Cùng một đàn đã được ghi nhận tại nhiều vị trí trong phiếu kiểm kê. Vui lòng kiểm tra lại.");
                }

                observedLocations[observedId] = observedLocation;

                if (!itemsById.TryGetValue(observedId, out var displacedItem)
                    || long.TryParse(rootKey, out var rootId) && observedId == rootId
                    || Id(displacedItem, "locationId") is not long sourceLocation || sourceLocation == observedLocation
                    || results[Text(displacedItem, "instrumentId")] is not JsonObject displacedResult
                    )
                {
                    continue;
                }

                var displacedStatus = Text(displacedResult, "conditionStatus");
                var priorTrace = displacedResult["locationTrace"] as JsonObject;
                var priorSteps = priorTrace?["steps"] as JsonArray;
                var isLegacyAutoMissing = displacedStatus == "wrong_location"
                    && Text(priorTrace ?? new JsonObject(), "outcome") == "not_found"
                    && priorSteps?.Count == 1
                    && priorSteps[0] is JsonObject priorStep
                    && Id(priorStep, "locationId") == sourceLocation
                    && Text(priorStep, "observation") == "empty";
                if (displacedStatus != "normal" && !isLegacyAutoMissing)
                {
                    continue;
                }

                if (displacedStatus == "normal")
                {
                    displacedResult["conditionStatus"] = "wrong_location";
                }

                displacedInstruments[observedId] = (sourceLocation, rootKey, index);
            }
        }
        var traced = items
            .Where(item => results[Text(item, "instrumentId")] is JsonObject entry
            && entry["locationTrace"] is JsonObject trace && Enabled(trace))
                .ToList();
        if (traced.Count == 0)
        {
            return result;
        }

        var instrumentIds = new HashSet<long>();
        var locationIds = new HashSet<long>();
        foreach (var item in traced)
        {
            if (Id(item, "instrumentId") is not long target || Id(item, "locationId") is not long origin)
            {
                throw new TraceConflict("Đàn đang kiểm kê chưa có vị trí được giao hợp lệ.");
            }

            instrumentIds.Add(target);
            locationIds.Add(origin);
            var trace = (JsonObject)results[Text(item, "instrumentId")]!["locationTrace"]!;
            if (trace["steps"] is not JsonArray steps || steps.Count is 0 or > 1000 || steps.Any(step => step is not JsonObject))
            {
                throw new TraceConflict("Chuỗi đối chiếu vị trí không hợp lệ.");
            }

            foreach (var step in steps.OfType<JsonObject>())
            {
                if (Id(step, "observedInstrumentId") is long observed)
                {
                    instrumentIds.Add(observed);
                }
            }
        }
        var instruments = await db.Instruments
            .AsNoTracking()
            .Include(i => i.Model)
            .Include(i => i.Location)
            .Where(i => instrumentIds.Contains(i.InstrumentId))
                .ToDictionaryAsync(i => i.InstrumentId, ct);
        var locations = await db.WarehouseLocations
            .AsNoTracking()
            .Where(l => locationIds.Contains(l.LocationId))
            .ToDictionaryAsync(l => l.LocationId, ct);
        foreach (var instrument in instruments.Values)
        {
            if (instrument.Location != null)
            {
                locations[instrument.Location.LocationId] = instrument.Location;
            }
        }

        foreach (var item in traced)
        {
            var target = Id(item, "instrumentId")!.Value;
            var entry = (JsonObject)results[Text(item, "instrumentId")]!;
            if (Text(entry, "conditionStatus") is not ("wrong_location" or "lost"))
            {
                throw new TraceConflict("Chỉ đối chiếu đàn đã được ghi nhận Không tìm thấy tại vị trí ban đầu.");
            }

            entry["conditionStatus"] = "wrong_location";
            var oldTrace = (JsonObject)entry["locationTrace"]!;
            var steps = ((JsonArray)oldTrace["steps"]!).OfType<JsonObject>().ToList();
            var canonical = new JsonArray();
            var expectedLocation = Id(item, "locationId")!.Value;
            var visitedLocations = new HashSet<long>();
            var visitedInstruments = new HashSet<long>();
            var outcome = "pending";
            long? foundLocation = null;
            string? foundLabel = null;
            for (var index = 0; index < steps.Count; index++)
            {
                var step = steps[index];
                if (Id(step, "locationId") != expectedLocation || !visitedLocations.Add(expectedLocation))
                {
                    throw new TraceConflict("Vị trí đối chiếu không khớp hoặc đã được kiểm tra trong chuỗi. Vui lòng kiểm tra lại.");
                }

                var current = new JsonObject
                {
                    ["locationId"] = expectedLocation,
                    ["locationLabel"] = Label(locations.GetValueOrDefault(expectedLocation)),
                    ["observation"] = Text(step, "observation")
                };
                canonical.Add(current);
                var observation = Text(step, "observation");
                if (observation == "empty")
                {
                    if (index != steps.Count - 1)
                    {
                        throw new TraceConflict("Chuỗi đối chiếu phải kết thúc ngay khi xác nhận ô trống.");
                    }

                    outcome = "not_found";
                    break;
                }
                if (observation == "" || observation == "instrument" && Id(step, "observedInstrumentId") is null)
                {
                    if (index != steps.Count - 1)
                    {
                        throw new TraceConflict("Vui lòng xác nhận đàn thực tế trước khi đối chiếu vị trí tiếp theo.");
                    }

                    break;
                }
                if (observation != "instrument" || Id(step, "observedInstrumentId") is not long observedId
                    || !instruments.TryGetValue(observedId, out var observed))
                {
                    throw new TraceConflict("Đàn thực tế được chọn không tồn tại. Vui lòng tải lại danh sách đàn.");
                }

                current["observedInstrumentId"] = observedId;
                current["observedInstrumentName"] = observed.Model?.ModelName ?? observed.InventoryNumber;
                current["observedSerialNumber"] = observed.SerialNumber;
                current["observedInstrumentStatus"] = observed.Status;
                current["expectedLocationId"] = observed.LocationId;
                current["expectedLocationLabel"] = Label(observed.Location);
                if (observedId == target)
                {
                    if (index == 0 || index != steps.Count - 1)
                    {
                        throw new TraceConflict("Xác nhận Đúng vị trí nếu đàn ban đầu đang ở ngay ô được giao.");
                    }

                    outcome = "found";
                    foundLocation = expectedLocation;
                    foundLabel = Text(current, "locationLabel");
                    break;
                }
                if (!visitedInstruments.Add(observedId))
                {
                    throw new TraceConflict("Một đàn không được ghi nhận tại nhiều ô trong cùng chuỗi đối chiếu.");
                }

                if (observed.LocationId is not long nextLocation)
                {
                    if (IsNotFoundStatus(observed.Status) && index == steps.Count - 1)
                    {
                        // A recovered instrument marked Lost has no recorded source location.
                        // The operator has physically found it in this step, so stop the chain
                        // here and let approval move it into this observed location.
                        outcome = "replacement_found";
                        foundLocation = expectedLocation;
                        foundLabel = Text(current, "locationLabel");
                        break;
                    }
                    if (requireComplete || index != steps.Count - 1)
                    {
                        throw new TraceConflict("Đàn được chọn chưa có vị trí đối chiếu tiếp. Chỉ đàn Không tìm thấy mới có thể được ghi nhận tại ô đang kiểm kê.");
                    }

                    break;
                }
                if (visitedLocations.Contains(nextLocation))
                {
                    if (requireComplete || index != steps.Count - 1)
                    {
                        throw new TraceConflict("Đàn được chọn chưa có vị trí đối chiếu tiếp hoặc dẫn về ô đã kiểm tra. Vui lòng kiểm tra lại hồ sơ vị trí.");
                    }

                    break;
                }
                expectedLocation = nextLocation;
            }
            if (requireComplete && outcome == "pending")
            {
                throw new TraceConflict("Vui lòng tiếp tục đối chiếu đến khi gặp ô trống hoặc tìm thấy đàn đang kiểm kê.");
            }

            entry["locationTrace"] = new JsonObject
            {
                ["enabled"] = true,
                ["steps"] = canonical,
                ["outcome"] = outcome,
                ["foundLocationId"] = foundLocation,
                ["foundLocationLabel"] = foundLabel
            };
        }

        // Rotate a completed swap chain for every piano that had been marked
        // normal in its original cell. This records the reciprocal check in
        // full, instead of inventing an "empty" observation for that cell.
        foreach (var (instrumentId, displaced) in displacedInstruments)
        {
            var rootTrace = results[displaced.RootKey]?["locationTrace"] as JsonObject;
            var rootSteps = (rootTrace?["steps"] as JsonArray ?? []).OfType<JsonObject>().ToList();
            var generatedSteps = new JsonArray();
            var outcome = "pending";
            long? foundLocation = null;
            string? foundLabel = null;
            if (rootTrace != null && Text(rootTrace, "outcome") == "found" && rootSteps.Count > 1
                && displaced.StepIndex < rootSteps.Count)
            {
                var rotated = rootSteps
                    .Skip(displaced.StepIndex + 1)
                    .Concat(rootSteps.Take(displaced.StepIndex + 1))
                    .ToList();
                if (Id(rotated[0], "locationId") == displaced.SourceLocation
                    && Id(rotated[^1], "observedInstrumentId") == instrumentId
                    && rotated.Select(step => Id(step, "locationId")).Distinct().Count() == rotated.Count)
                {
                    foreach (var step in rotated)
                    {
                        generatedSteps.Add(step.DeepClone());
                    }

                    outcome = "found";
                    foundLocation = Id(rotated[^1], "locationId");
                    foundLabel = Text(rotated[^1], "locationLabel");
                }
            }
            if (rootTrace != null && Text(rootTrace, "outcome") == "found" && outcome != "found")
            {
                throw new TraceConflict("Không thể tạo chuỗi đối chiếu ngược đầy đủ cho đàn đã được ghi nhận ở vị trí khác. Vui lòng kiểm tra lại chuỗi.");
            }

            if (outcome == "pending" && rootTrace != null && Text(rootTrace, "outcome") == "not_found")
            {
                generatedSteps.Add(new JsonObject
                {
                    ["locationId"] = displaced.SourceLocation,
                    ["locationLabel"] = rootSteps.FirstOrDefault(step => Id(step, "locationId") == displaced.SourceLocation)?["locationLabel"]?.DeepClone(),
                    ["observation"] = "empty"
                });
                outcome = "not_found";
            }
            if (outcome == "pending")
            {
                generatedSteps.Add(new JsonObject
                {
                    ["locationId"] = displaced.SourceLocation,
                    ["locationLabel"] = rootSteps.FirstOrDefault(step => Id(step, "locationId") == displaced.SourceLocation)?["locationLabel"]?.DeepClone(),
                    ["observation"] = ""
                });
            }

            results[Text(itemsById[instrumentId], "instrumentId")]!["locationTrace"] = new JsonObject
            {
                ["enabled"] = true,
                ["steps"] = generatedSteps,
                ["outcome"] = outcome,
                ["foundLocationId"] = foundLocation,
                ["foundLocationLabel"] = foundLabel
            };
        }

        var finalSightings = new Dictionary<long, long>();
        void RecordSighting(long instrumentId, long locationId)
        {
            if (finalSightings.TryGetValue(instrumentId, out var prior) && prior != locationId)
            {
                throw new TraceConflict("Cùng một đàn đang được ghi nhận có mặt ở nhiều vị trí. Vui lòng kiểm tra lại kết quả kiểm kê.");
            }

            finalSightings[instrumentId] = locationId;
        }
        foreach (var item in items)
        {
            var id = Id(item, "instrumentId");
            if (id is long instrumentId && Text(results[Text(item, "instrumentId")] as JsonObject ?? new JsonObject(), "conditionStatus") == "normal"
                && Id(item, "locationId") is long locationId)
            {
                RecordSighting(instrumentId, locationId);
            }
        }
        foreach (var entry in results
            .Select(pair => pair.Value as JsonObject)
            .Where(entry => entry != null))
        {
            foreach (var step in (entry!["locationTrace"]?["steps"] as JsonArray ?? []).OfType<JsonObject>())
            {
                if (Text(step, "observation") == "instrument" && Id(step, "observedInstrumentId") is long instrumentId
                                && Id(step, "locationId") is long locationId)
                {
                    RecordSighting(instrumentId, locationId);
                }
            }
        }

        return result;
    }
}
