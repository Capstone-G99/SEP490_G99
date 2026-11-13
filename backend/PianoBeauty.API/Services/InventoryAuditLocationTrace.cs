using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.Services;

public sealed class InventoryAuditLocationTrace(PianoBeautyDbContext db)
{
    public sealed class TraceConflict(string message) : Exception(message);
    private static string Text(JsonObject value, string key) => value[key]?.ToString() ?? "";
    private static long? Id(JsonObject value, string key) => long.TryParse(Text(value, key), out var id) && id > 0 ? id : null;
    private static bool Enabled(JsonObject trace) => trace["enabled"] is JsonValue value && value.TryGetValue<bool>(out var enabled) && enabled;
    private static string Label(WarehouseLocation? location) => location is null ? "Chưa có vị trí lưu kho"
        : string.Join(" › ", new[] { location.Zone, location.Aisle, string.IsNullOrWhiteSpace(location.Rack) ? null
            : location.Rack.StartsWith("Ô ", StringComparison.OrdinalIgnoreCase) ? location.Rack : "Ô " + location.Rack }.Where(v => !string.IsNullOrWhiteSpace(v)))
            is { Length: > 0 } label ? label : location.LocationName ?? "Vị trí chưa có tên";

    public async Task<JsonObject> Normalize(JsonObject task, JsonObject input, bool requireComplete, CancellationToken ct = default)
    {
        var result = (JsonObject)input.DeepClone();
        if (result["instrumentResults"] is not JsonObject results) return result;
        var items = (task["items"] as JsonArray ?? new JsonArray()).OfType<JsonObject>()
            .Where(item => Text(item, "type") == "INSTRUMENT").ToList();
        foreach (var item in items)
            if (results[Text(item, "instrumentId")] is JsonObject entry
                && (entry["locationTrace"] is not JsonObject trace || !Enabled(trace))) entry.Remove("locationTrace");
        var traced = items.Where(item => results[Text(item, "instrumentId")] is JsonObject entry
            && entry["locationTrace"] is JsonObject trace && Enabled(trace)).ToList();
        if (traced.Count == 0) return result;
        var instrumentIds = new HashSet<long>();
        var locationIds = new HashSet<long>();
        foreach (var item in traced)
        {
            if (Id(item, "instrumentId") is not long target || Id(item, "locationId") is not long origin)
                throw new TraceConflict("Đàn đang kiểm kê chưa có vị trí được giao hợp lệ.");
            instrumentIds.Add(target); locationIds.Add(origin);
            var trace = (JsonObject)results[Text(item, "instrumentId")]!["locationTrace"]!;
            if (trace["steps"] is not JsonArray steps || steps.Count is 0 or > 1000 || steps.Any(step => step is not JsonObject))
                throw new TraceConflict("Chuỗi đối chiếu vị trí không hợp lệ.");
            foreach (var step in steps.OfType<JsonObject>())
                if (Id(step, "observedInstrumentId") is long observed) instrumentIds.Add(observed);
        }
        var instruments = await db.Instruments.AsNoTracking().Include(i => i.Model).Include(i => i.Location)
            .Where(i => instrumentIds.Contains(i.InstrumentId)).ToDictionaryAsync(i => i.InstrumentId, ct);
        var locations = await db.WarehouseLocations.AsNoTracking().Where(l => locationIds.Contains(l.LocationId)).ToDictionaryAsync(l => l.LocationId, ct);
        foreach (var instrument in instruments.Values)
            if (instrument.Location != null) locations[instrument.Location.LocationId] = instrument.Location;
        foreach (var item in traced)
        {
            var target = Id(item, "instrumentId")!.Value;
            var entry = (JsonObject)results[Text(item, "instrumentId")]!;
            if (Text(entry, "conditionStatus") is not ("wrong_location" or "lost"))
                throw new TraceConflict("Chỉ đối chiếu đàn đã được ghi nhận Không tìm thấy tại vị trí ban đầu.");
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
                    throw new TraceConflict("Vị trí đối chiếu không khớp hoặc đã được kiểm tra trong chuỗi. Vui lòng kiểm tra lại.");
                var current = new JsonObject { ["locationId"] = expectedLocation,
                    ["locationLabel"] = Label(locations.GetValueOrDefault(expectedLocation)), ["observation"] = Text(step, "observation") };
                canonical.Add(current);
                var observation = Text(step, "observation");
                if (observation == "empty")
                {
                    if (index != steps.Count - 1) throw new TraceConflict("Chuỗi đối chiếu phải kết thúc ngay khi xác nhận ô trống.");
                    outcome = "not_found";
                    break;
                }
                if (observation == "" || observation == "instrument" && Id(step, "observedInstrumentId") is null)
                {
                    if (index != steps.Count - 1) throw new TraceConflict("Vui lòng xác nhận đàn thực tế trước khi đối chiếu vị trí tiếp theo.");
                    break;
                }
                if (observation != "instrument" || Id(step, "observedInstrumentId") is not long observedId
                    || !instruments.TryGetValue(observedId, out var observed))
                    throw new TraceConflict("Đàn thực tế được chọn không tồn tại. Vui lòng tải lại danh sách đàn.");
                current["observedInstrumentId"] = observedId;
                current["observedInstrumentName"] = observed.Model?.ModelName ?? observed.InventoryNumber;
                current["observedSerialNumber"] = observed.SerialNumber;
                current["expectedLocationId"] = observed.LocationId;
                current["expectedLocationLabel"] = Label(observed.Location);
                if (observedId == target)
                {
                    if (index == 0 || index != steps.Count - 1) throw new TraceConflict("Xác nhận Đúng vị trí nếu đàn ban đầu đang ở ngay ô được giao.");
                    outcome = "found"; foundLocation = expectedLocation; foundLabel = Text(current, "locationLabel");
                    break;
                }
                if (!visitedInstruments.Add(observedId)) throw new TraceConflict("Một đàn không được ghi nhận tại nhiều ô trong cùng chuỗi đối chiếu.");
                if (observed.LocationId is not long nextLocation || visitedLocations.Contains(nextLocation))
                {
                    if (requireComplete || index != steps.Count - 1)
                        throw new TraceConflict("Đàn được chọn chưa có vị trí đối chiếu tiếp hoặc dẫn về ô đã kiểm tra. Vui lòng kiểm tra lại hồ sơ vị trí.");
                    break;
                }
                expectedLocation = nextLocation;
            }
            if (requireComplete && outcome == "pending")
                throw new TraceConflict("Vui lòng tiếp tục đối chiếu đến khi gặp ô trống hoặc tìm thấy đàn đang kiểm kê.");
            entry["locationTrace"] = new JsonObject
            {
                ["enabled"] = true, ["steps"] = canonical, ["outcome"] = outcome,
                ["foundLocationId"] = foundLocation, ["foundLocationLabel"] = foundLabel
            };
        }
        return result;
    }
}
