using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Services;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/inventory-audit-tasks")]
[Authorize]
public sealed class InventoryAuditTasksController(InventoryAuditStore store, PianoBeautyDbContext db,
    ICurrentUserService actor) : ControllerBase
{
    private bool IsOwner => User.IsInRole("BUSINESS_OWNER") || User.IsInRole("OWNER") || User.IsInRole("ADMIN");
    private bool IsStaff => User.IsInRole("WAREHOUSE_STAFF") || User.IsInRole("STAFF");
    private static string Text(JsonObject value, string key) => value[key]?.ToString() ?? "";
    private static long? Id(JsonObject value, string key) => long.TryParse(Text(value, key), out var id) ? id : null;
    private bool Assigned(JsonObject task) => IsStaff && actor.UserId != null && Id(task, "staffId") == actor.UserId;
    private IActionResult Error(int code, string message) => StatusCode(code, new { error = new { message } });
    private static string Now => DateTime.UtcNow.ToString("O");
    private static bool IsOverdue(JsonObject task)
    {
        var terminal = new[] { "approved", "completed", "cancelled", "canceled" };
        return !terminal.Contains(Text(task, "status"))
            && DateOnly.TryParse(Text(task, "deadline"), out var deadline)
            && deadline < DateOnly.FromDateTime(DateTime.UtcNow);
    }

    private static void StampOverdue(JsonObject task) => task["isOverdue"] = IsOverdue(task);

    private void RecordHistory(JsonObject task, string action, string name, string? note = null, string? reportId = null)
    {
        if (task["history"] is not JsonArray) task["history"] = new JsonArray();
        ((JsonArray)task["history"]!).Add(new JsonObject
        {
            ["id"] = Guid.NewGuid().ToString("N"), ["action"] = action, ["at"] = Now,
            ["actorId"] = actor.UserId, ["actorName"] = name, ["note"] = note, ["reportId"] = reportId
        });
    }

    [HttpGet]
    public Task<IActionResult> GetAll() => store.Access<IActionResult>(state =>
    {
        var tasks = state.Tasks.Where(t => IsOwner || Assigned(t)).OrderByDescending(t => Text(t, "createdAt")).ToList();
        tasks.ForEach(StampOverdue);
        var ids = tasks.Select(t => Text(t, "id")).ToHashSet();
        return Task.FromResult<IActionResult>(Ok(new { tasks, reports = state.Reports.Where(r => ids.Contains(Text(r, "taskId"))).ToList() }));
    });

    private async Task<JsonObject?> BuildTask(JsonObject input, bool importing, CancellationToken ct)
    {
        var staffId = Id(input, "staffId");
        var staff = await db.Users.Include(u => u.Role).SingleOrDefaultAsync(u => u.UserId == staffId, ct);
        if (staff is null || (!importing && !staff.IsActive) || staff.Role.RoleCode is not ("WAREHOUSE_STAFF" or "STAFF")) return null;
        var locations = input["locations"] as JsonArray ?? input["selectedLocations"] as JsonArray;
        if (locations is null || locations.Count == 0 || locations.Count > 5000) return null;
        var locationIds = locations.OfType<JsonObject>().Select(l => Id(l, "locationId")).ToList();
        if (locationIds.Count != locations.Count || locationIds.Any(id => id is null)) return null;
        if (!importing && await db.WarehouseLocations.CountAsync(l => locationIds.Contains(l.LocationId) && l.IsActive, ct) != locationIds.Distinct().Count()) return null;
        if (!DateOnly.TryParse(Text(input, "deadline"), out _)) return null;
        var owner = await db.Users.SingleAsync(u => u.UserId == actor.UserId, ct);
        var task = (JsonObject)input.DeepClone();
        task.Remove("selectedLocations");
        task["id"] = importing && !string.IsNullOrWhiteSpace(Text(input, "id")) ? Text(input, "id") : "KK-" + Guid.NewGuid().ToString("N");
        task["title"] = string.IsNullOrWhiteSpace(Text(input, "title")) ? "Kiểm kê kho hàng" : Text(input, "title").Trim();
        task["staffId"] = staff.UserId;
        task["staffName"] = staff.FullName;
        task["staffUsername"] = staff.Username;
        task["createdById"] = owner.UserId;
        task["createdByName"] = owner.FullName;
        task["createdByUsername"] = owner.Username;
        task["createdAt"] = importing && !string.IsNullOrEmpty(Text(input, "createdAt")) ? Text(input, "createdAt") : Now;
        task["updatedAt"] = Now;
        task["status"] = importing && new[] { "pending", "in_progress", "submitted", "approved", "rejected", "completed" }.Contains(Text(input, "status")) ? Text(input, "status") : "pending";
        task["locations"] = locations.DeepClone();
        task["locationCount"] = locations.Count;
        task["items"] = (input["items"] as JsonArray)?.DeepClone() ?? new JsonArray();
        task["itemCount"] = (task["items"] as JsonArray)?.Count ?? 0;
        task["serverBacked"] = true;
        if (!importing)
        {
            task["history"] = new JsonArray();
            RecordHistory(task, "assigned", owner.FullName, Text(task, "note"));
        }
        return task;
    }

    [HttpPost]
    public async Task<IActionResult> Create(JsonObject input, CancellationToken ct)
    {
        if (!IsOwner || actor.UserId is null) return Forbid();
        var task = await BuildTask(input, false, ct);
        if (task is null) return Error(400, "Nhân viên, hạn hoàn thành hoặc vị trí kiểm kê không hợp lệ.");
        return await store.Access<IActionResult>(state => { state.Tasks.Add(task); return Task.FromResult<IActionResult>(Ok(task)); }, true);
    }

    public record LegacyData(List<JsonObject> Tasks, List<JsonObject> Reports);
    [HttpPost("import")]
    public async Task<IActionResult> Import(LegacyData input, CancellationToken ct)
    {
        if (!IsOwner || actor.UserId is null) return Forbid();
        var valid = new List<JsonObject>();
        foreach (var old in input.Tasks.Where(t => Id(t, "createdById") == actor.UserId && !string.IsNullOrEmpty(Text(t, "id"))))
        {
            var task = await BuildTask(old, true, ct);
            if (task != null) valid.Add(task);
        }
        return await store.Access<IActionResult>(state =>
        {
            foreach (var task in valid)
            {
                if (state.Tasks.Any(t => Text(t, "id") == Text(task, "id"))) continue;
                state.Tasks.Add(task);
                state.Reports.AddRange(input.Reports.Where(r => Text(r, "taskId") == Text(task, "id")).Select(r => (JsonObject)r.DeepClone()));
            }
            return Task.FromResult<IActionResult>(Ok(new { imported = valid.Count }));
        }, true);
    }

    [HttpPatch("{taskId}")]
    public Task<IActionResult> Update(string taskId, JsonObject updates) => store.Access<IActionResult>(async state =>
    {
        var task = state.Tasks.SingleOrDefault(t => Text(t, "id") == taskId);
        if (task is null) return NotFound();
        if (!IsOwner && !Assigned(task)) return Forbid();
        var status = Text(task, "status");
        var requestedStatus = Text(updates, "status");
        if (updates.ContainsKey("deadline"))
        {
            if (!IsOwner) return Forbid();
            if (status is "approved" or "completed" or "cancelled" or "canceled")
                return Error(409, "Không thể gia hạn nhiệm vụ đã hoàn thành hoặc đã hủy.");
            if (!DateOnly.TryParse(Text(updates, "deadline"), out var newDeadline))
                return Error(400, "Thời hạn mới không hợp lệ.");
            if (!DateOnly.TryParse(Text(task, "deadline"), out var oldDeadline) || newDeadline <= oldDeadline)
                return Error(400, "Thời hạn mới phải sau thời hạn hiện tại.");
            if (newDeadline < DateOnly.FromDateTime(DateTime.UtcNow))
                return Error(400, "Thời hạn mới không được nằm trong quá khứ.");
            var reason = Text(updates, "extensionReason").Trim();
            if (string.IsNullOrWhiteSpace(reason)) return Error(400, "Vui lòng nhập lý do gia hạn.");

            var ownerName = User.Identity?.Name ?? $"Người dùng #{actor.UserId}";
            var extension = new JsonObject
            {
                ["id"] = Guid.NewGuid().ToString("N"), ["oldDeadline"] = oldDeadline.ToString("yyyy-MM-dd"),
                ["newDeadline"] = newDeadline.ToString("yyyy-MM-dd"), ["reason"] = reason,
                ["extendedAt"] = Now, ["extendedById"] = actor.UserId, ["extendedBy"] = ownerName
            };
            if (task["deadlineExtensions"] is not JsonArray extensions) task["deadlineExtensions"] = extensions = new JsonArray();
            extensions.Add(extension);
            task["deadline"] = newDeadline.ToString("yyyy-MM-dd");
            task["extendedAt"] = extension["extendedAt"]?.DeepClone();
            task["extendedBy"] = ownerName;
            task["extensionReason"] = reason;
            RecordHistory(task, "deadline_extended", ownerName,
                $"Gia hạn từ {oldDeadline:dd/MM/yyyy} đến {newDeadline:dd/MM/yyyy}. Lý do: {reason}");
        }
        if (!string.IsNullOrEmpty(requestedStatus))
        {
            var valid = IsOwner
                ? status == "submitted" && (requestedStatus is "approved" or "rejected")
                : (status is "pending" or "rejected" or "in_progress") && requestedStatus == "in_progress";
            if (!valid) return Error(409, "Trạng thái nhiệm vụ không cho phép thao tác này.");
            if (requestedStatus == "approved")
            {
                var submitted = state.Reports.SingleOrDefault(r => Text(r, "taskId") == taskId);
                if (submitted == null || actor.UserId == null) return Error(409, "Không tìm thấy báo cáo để duyệt.");
                try
                {
                    var applied = await new InventoryAuditStockUpdater(db).Apply(task, submitted, actor.UserId.Value);
                    InventoryAuditStockUpdater.Stamp(task, submitted, applied);
                }
                catch (InventoryAuditStockUpdater.StockConflict conflict) { db.ChangeTracker.Clear(); return Error(409, conflict.Message); }
            }
            task["status"] = requestedStatus;
            var fields = IsOwner
                ? new[] { "completedAt", "approvedAt", "managerNotes", "appliedUpdates", "rejectedAt", "rejectionReason" }
                : Array.Empty<string>();
            foreach (var field in fields) if (updates.ContainsKey(field)) task[field] = updates[field]?.DeepClone();
            if (requestedStatus == "approved")
            {
                task["approvedBy"] = User.Identity?.Name ?? "Owner";
                task["approvedAt"] = Now;
            }
            if (requestedStatus == "rejected")
            {
                task["rejectedBy"] = User.Identity?.Name ?? "Owner";
                task["rejectedAt"] = Now;
            }
            if (requestedStatus != status)
            {
                var name = IsOwner ? User.Identity?.Name ?? $"Người dùng #{actor.UserId}" : Text(task, "staffName");
                var note = requestedStatus == "rejected" ? Text(task, "rejectionReason") : Text(task, "managerNotes");
                RecordHistory(task, requestedStatus, name, note, Text(task, "reportId"));
                if (requestedStatus is "approved" or "rejected")
                {
                    var report = state.Reports.SingleOrDefault(r => Text(r, "taskId") == taskId);
                    if (report != null) report["review"] = new JsonObject
                    {
                        ["status"] = requestedStatus, ["at"] = Now, ["actorId"] = actor.UserId,
                        ["actorName"] = name, ["note"] = note
                    };
                }
            }
        }
        // Older receiving records may need live container details added before reporting.
        // Preserve the assigned scope and every original item; only append missing boxes.
        if (Assigned(task) && updates["items"] is JsonArray extras)
        {
            if (status is not ("pending" or "in_progress" or "rejected")) return Error(409, "Nhiệm vụ đã gửi báo cáo.");
            var locationIds = ((JsonArray)task["locations"]!).OfType<JsonObject>().Select(l => Id(l, "locationId")).ToHashSet();
            var items = (JsonArray)task["items"]!;
            foreach (var extra in extras.OfType<JsonObject>().Where(i => Text(i, "type") is "CONTAINER" or "SPARE_PART_CONTAINER" && locationIds.Contains(Id(i, "locationId"))))
                if (!items.OfType<JsonObject>().Any(i => Text(i, "containerId") == Text(extra, "containerId"))) items.Add(extra.DeepClone());
            task["itemCount"] = items.Count;
        }
        task["updatedAt"] = Now;
        StampOverdue(task);
        return Ok(task);
    }, true);

    [HttpPost("{taskId}/report")]
    public Task<IActionResult> Submit(string taskId, JsonObject input) => store.Access<IActionResult>(state =>
    {
        var task = state.Tasks.SingleOrDefault(t => Text(t, "id") == taskId);
        if (task is null) return Task.FromResult<IActionResult>(NotFound());
        if (!Assigned(task)) return Task.FromResult<IActionResult>(Forbid());
        if (Text(task, "status") is not ("pending" or "in_progress" or "rejected")) return Task.FromResult(Error(409, "Nhiệm vụ không còn chờ gửi kết quả."));
        var report = (JsonObject)input.DeepClone();
        var damaged = new JsonArray();
        var lost = new JsonArray();
        foreach (var item in ((JsonArray)task["items"]!).OfType<JsonObject>().Where(i => Text(i, "type") == "INSTRUMENT"))
        {
            var id = item["instrumentId"]?.ToString() ?? Text(item, "id");
            var result = report["instrumentResults"]?[id] as JsonObject;
            var condition = result is null ? "" : Text(result, "conditionStatus");
            if (condition is not ("normal" or "damaged" or "lost")) return Task.FromResult(Error(400, "Vui lòng kiểm tra đầy đủ tình trạng đàn."));
            var isNew = Text(item, "condition").Equals("New", StringComparison.OrdinalIgnoreCase) || Text(item, "condition").Contains("mới", StringComparison.OrdinalIgnoreCase);
            if (condition == "lost" || condition == "damaged" && isNew)
            {
                var detail = new JsonObject { ["instrumentId"] = item["instrumentId"]?.DeepClone(), ["inventoryNumber"] = Text(item, "inventoryNumber"),
                    ["serialNumber"] = Text(item, "serialNumber"), ["name"] = Text(item, "name"), ["originalCondition"] = Text(item, "condition"),
                    ["originalStatus"] = Text(item, "status"), ["conditionStatus"] = condition, ["isNewDamaged"] = condition == "damaged" && isNew,
                    ["isLost"] = condition == "lost", ["note"] = result?["note"]?.DeepClone(), ["locationCode"] = Text(item, "locationCode"), ["rawItem"] = item.DeepClone() };
                if (condition == "lost") lost.Add(detail); else damaged.Add(detail);
            }
        }
        report["id"] = "RP-" + Guid.NewGuid().ToString("N");
        report["taskId"] = taskId;
        report["taskTitle"] = Text(task, "title");
        report["submittedBy"] = Text(task, "staffName");
        report["submittedAt"] = Now;
        report["submittedById"] = actor.UserId;
        report["items"] = task["items"]?.DeepClone();
        report["locations"] = task["locations"]?.DeepClone();
        report.Remove("review");
        var previous = state.Reports.SingleOrDefault(r => Text(r, "taskId") == taskId);
        var versions = previous?["previousReports"]?.DeepClone() as JsonArray ?? new JsonArray();
        if (previous != null)
        {
            var snapshot = (JsonObject)previous.DeepClone();
            snapshot.Remove("previousReports");
            versions.Add(snapshot);
        }
        report["previousReports"] = versions;
        report["findings"] = new JsonObject { ["damagedCount"] = damaged.Count, ["newDamagedCount"] = damaged.Count, ["lostCount"] = lost.Count,
            ["damagedInstruments"] = damaged, ["lostInstruments"] = lost };
        state.Reports.RemoveAll(r => Text(r, "taskId") == taskId);
        state.Reports.Add(report);
        task["status"] = "submitted";
        task["submittedAt"] = Text(report, "submittedAt");
        task["updatedAt"] = Now;
        task["reportId"] = Text(report, "id");
        RecordHistory(task, "submitted", Text(task, "staffName"), Text(report, "generalNote"), Text(report, "id"));
        task["findingsSummary"] = new JsonObject { ["damagedCount"] = damaged.Count, ["newDamagedCount"] = damaged.Count, ["lostCount"] = lost.Count };
        return Task.FromResult<IActionResult>(Ok(report));
    }, true);

    [HttpGet("{taskId}/items/{itemKey}/history")]
    public async Task<IActionResult> ItemHistory(string taskId, string itemKey, CancellationToken ct)
    {
        if (!IsOwner) return Forbid();
        var item = await store.Access(state =>
        {
            var task = state.Tasks.SingleOrDefault(t => Text(t, "id") == taskId);
            var found = (task?["items"] as JsonArray)?.OfType<JsonObject>().FirstOrDefault(i =>
                InventoryAuditItemHistory.Key(i) == itemKey);
            return Task.FromResult(found?.DeepClone() as JsonObject);
        });
        if (item is null) return NotFound();
        return Ok(await new InventoryAuditItemHistory(db).Read(item, ct));
    }

    [HttpDelete("{taskId}")]
    public Task<IActionResult> Delete(string taskId) => store.Access<IActionResult>(state =>
    {
        if (!IsOwner) return Task.FromResult<IActionResult>(Forbid());
        var task = state.Tasks.SingleOrDefault(t => Text(t, "id") == taskId);
        if (task is null) return Task.FromResult<IActionResult>(NotFound());
        if (Text(task, "status") is not ("pending" or "rejected")) return Task.FromResult(Error(409, "Chỉ có thể xóa nhiệm vụ đang chờ hoặc yêu cầu kiểm lại."));
        state.Tasks.Remove(task);
        state.Reports.RemoveAll(r => Text(r, "taskId") == taskId);
        return Task.FromResult<IActionResult>(Ok());
    }, true);
}
