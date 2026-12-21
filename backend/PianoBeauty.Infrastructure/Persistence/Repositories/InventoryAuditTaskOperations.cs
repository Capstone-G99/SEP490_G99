using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using System.Text.Json.Nodes;
using System.Globalization;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Features.Inventory.DTOs;


namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class InventoryAuditTaskOperations(
    InventoryAuditStore store,
    PianoBeautyDbContext db,
    ICurrentUserService actor,
        InventoryAuditActorDto caller)
{
    private bool IsOwner => caller.IsOwner;
    private bool IsStaff => caller.IsStaff;
    private static string Text(JsonObject value, string key)
    {
        return value[key]?.ToString() ?? "";
    }
    private static long? Id(JsonObject value, string key)
    {
        return long.TryParse(Text(value, key), out var id) ? id : null;
    }
    private bool Assigned(JsonObject task)
    {
        return IsStaff && actor.UserId != null && Id(task, "staffId") == actor.UserId;
    }
    private OperationOutcome Error(int code, string message)
    {
        return OperationOutcome.WithBody(code, new
        {
            error = new
            {
                message
            }
        });
    }
    private static string Now => DateTime.UtcNow.ToString("O");
    private static bool TryDeadline(string value, out DateTimeOffset deadline)
    {
        if (DateOnly.TryParseExact(value, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var day))
        {
            deadline = new DateTimeOffset(day.ToDateTime(TimeOnly.MaxValue), TimeSpan.FromHours(7));
            return true;
        }
        deadline = default;
        return value.Contains('T') && DateTimeOffset.TryParse(
            value,
            CultureInfo.InvariantCulture,
            DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal,
                out deadline);
    }

    private static bool IsOverdue(JsonObject task)
    {
        var terminal = new[] { "approved", "completed", "cancelled", "canceled" };
        return !terminal.Contains(Text(task, "status"))
            && TryDeadline(Text(task, "deadline"), out var deadline)
            && deadline < DateTimeOffset.UtcNow;
    }

    private static void StampOverdue(JsonObject task)
    {
        task["isOverdue"] = IsOverdue(task);
    }

    private void RecordHistory(
        JsonObject task,
        string action,
        string name,
        string? note = null,
        string? reportId = null)
    {
        if (task["history"] is not JsonArray)
        {
            task["history"] = new JsonArray();
        }

        ((JsonArray)task["history"]!).Add(new JsonObject
        {
            ["id"] = Guid.NewGuid().ToString("N"),
            ["action"] = action,
            ["at"] = Now,
            ["actorId"] = actor.UserId,
            ["actorName"] = name,
            ["note"] = note,
            ["reportId"] = reportId
        });
    }

    public Task<OperationOutcome> GetAll(CancellationToken ct)
    {
        return store.ReadAsync<OperationOutcome>(state =>
    {
        var tasks = state.Tasks
            .Where(t => IsOwner || Assigned(t))
            .OrderByDescending(t => Text(t, "createdAt"))
            .ToList();
        tasks.ForEach(StampOverdue);
        var ids = tasks.Select(t => Text(t, "id")).ToHashSet();
        return Task.FromResult<OperationOutcome>(OperationOutcome.Success(new
        {
            tasks,
            reports = state.Reports.Where(r => ids.Contains(Text(r, "taskId"))).ToList()
        }));
    }, ct);
    }

    private async Task<JsonObject?> BuildTask(JsonObject input, bool importing, CancellationToken ct)
    {
        var staffId = Id(input, "staffId");
        var staff = await db.Users
            .Include(u => u.Role)
            .SingleOrDefaultAsync(u => u.UserId == staffId, ct);
        if (staff is null || (!importing && !staff.IsActive) || staff.Role.RoleCode is not "WAREHOUSE_STAFF")
        {
            return null;
        }

        var locations = input["locations"] as JsonArray ?? input["selectedLocations"] as JsonArray;
        if (locations is null || locations.Count == 0 || locations.Count > 5000)
        {
            return null;
        }

        var locationIds = locations.OfType<JsonObject>().Select(l => Id(l, "locationId")).ToList();
        if (locationIds.Count != locations.Count || locationIds.Any(id => id is null))
        {
            return null;
        }

        if (!importing && await db.WarehouseLocations.CountAsync(l => locationIds.Contains(l.LocationId) && l.IsActive, ct) != locationIds.Distinct().Count())
        {
            return null;
        }

        if (!TryDeadline(Text(input, "deadline"), out _))
        {
            return null;
        }

        var owner = await db.Users.SingleAsync(u => u.UserId == actor.UserId, ct);
        var task = (JsonObject)input.DeepClone();
        task.Remove("selectedLocations");
        if (importing && !string.IsNullOrWhiteSpace(Text(input, "id")))
        {
            task["id"] = Text(input, "id");
        }
        else
        {
            task.Remove("id");
        }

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

    public async Task<OperationOutcome> Create(JsonObject input, CancellationToken ct)
    {
        if (!IsOwner || actor.UserId is null)
        {
            return OperationOutcome.Denied();
        }

        var task = await BuildTask(input, false, ct);
        if (task is null)
        {
            return Error(400, "Nhân viên, hạn hoàn thành hoặc vị trí kiểm kê không hợp lệ.");
        }

        // Orders can reserve an instrument while the owner is selecting locations.
        var instrumentIds = task["items"]!.AsArray().OfType<JsonObject>()
            .Select(item => Id(item, "instrumentId")).OfType<long>().ToList();
        var selectedIds = task["locations"]!.AsArray().OfType<JsonObject>()
            .Select(location => Id(location, "locationId")).OfType<long>().ToList();
        if (await db.Instruments.AnyAsync(i =>
            (i.Status == "Reserved" || i.Status == "Dispatching") &&
            (instrumentIds.Contains(i.InstrumentId) ||
             (i.LocationId.HasValue && selectedIds.Contains(i.LocationId.Value))), ct))
        {
            return Error(409, "Có đàn đã được thêm vào đơn xuất hàng. Vui lòng kiểm tra lại phạm vi kiểm kê.");
        }

        return await store.Access<OperationOutcome>(state =>
                {
                    var highest = state.Tasks
                        .Select(existing => Text(existing, "id"))
                        .Where(id => id.StartsWith("KK-", StringComparison.OrdinalIgnoreCase))
                        .Select(id => id[3..])
                        .Where(suffix => suffix.Length >= 4 && suffix.All(char.IsAsciiDigit))
                        .Select(suffix => long.TryParse(suffix, NumberStyles.None, CultureInfo.InvariantCulture, out var number) ? number : 0)
                        .DefaultIfEmpty(0)
                            .Max();
                    task["id"] = $"KK-{checked(highest + 1):D4}";
                    state.Tasks.Add(task);
                    return Task.FromResult<OperationOutcome>(OperationOutcome.Success(task));
                }, true);
    }

    public async Task<OperationOutcome> Import(InventoryAuditLegacyDataDto input, CancellationToken ct)
    {
        if (!IsOwner || actor.UserId is null)
        {
            return OperationOutcome.Denied();
        }

        var valid = new List<JsonObject>();
        foreach (var old in input.Tasks.Where(t => Id(t, "createdById") == actor.UserId && !string.IsNullOrEmpty(Text(t, "id"))))
        {
            var task = await BuildTask(old, true, ct);
            if (task != null)
            {
                valid.Add(task);
            }
        }
        return await store.Access<OperationOutcome>(state =>
        {
            foreach (var task in valid)
            {
                if (state.Tasks.Any(t => Text(t, "id") == Text(task, "id")))
                {
                    continue;
                }

                state.Tasks.Add(task);
                state.Reports.AddRange(input.Reports
                    .Where(r => Text(r, "taskId") == Text(task, "id"))
                    .Select(r => (JsonObject)r.DeepClone()));
            }
            return Task.FromResult<OperationOutcome>(OperationOutcome.Success(new
            {
                imported = valid.Count
            }));
        }, true);
    }

    public Task<OperationOutcome> RequestExtension(string taskId, JsonObject input)
    {
        return store.Access<OperationOutcome>(async state =>
    {
        var task = state.Tasks.SingleOrDefault(t => Text(t, "id") == taskId);
        if (task is null)
        {
            return OperationOutcome.Missing();
        }

        if (!Assigned(task))
        {
            return OperationOutcome.Denied();
        }

        if (Text(task, "status") is not ("pending" or "in_progress" or "rejected") || !IsOverdue(task))
        {
            return Error(409, "Chỉ được xin gia hạn nhiệm vụ quá hạn chưa gửi kết quả.");
        }

        if (task["extensionRequest"] is JsonObject pending && Text(pending, "status") == "pending")
        {
            return Error(409, "Yêu cầu gia hạn đang chờ Owner xử lý.");
        }

        var reason = Text(input, "reason").Trim();
        if (reason.Length is 0 or > 500)
        {
            return Error(400, "Vui lòng nhập lý do xin gia hạn, tối đa 500 ký tự.");
        }

        var request = new JsonObject
        {
            ["id"] = Guid.NewGuid().ToString("N"),
            ["status"] = "pending",
            ["reason"] = reason,
            ["deadline"] = Text(task, "deadline"),
            ["requestedAt"] = Now,
            ["requestedById"] = actor.UserId,
            ["requestedBy"] = Text(task, "staffName")
        };
        var draft = input["draft"] as JsonObject ?? new JsonObject();
        var snapshot = new JsonObject { ["generalNote"] = Text(draft, "generalNote") };
        foreach (var field in new[] { "instrumentResults", "containerResults", "locationSummaries" })
        {
            snapshot[field] = (draft[field] as JsonObject)?.DeepClone() ?? new JsonObject();
        }

        try
        {
            request["draft"] = await new InventoryAuditLocationTrace(db).Normalize(task, snapshot, false);
        }
        catch (InventoryAuditLocationTrace.TraceConflict conflict) { return Error(400, conflict.Message); }
        task["extensionRequest"] = request;
        task["updatedAt"] = Now;
        RecordHistory(task, "extension_requested", Text(task, "staffName"), reason);
        StampOverdue(task);
        return OperationOutcome.Success(task);
    }, true);
    }

    public Task<OperationOutcome> RejectExtension(string taskId)
    {
        return store.Access<OperationOutcome>(state =>
    {
        if (!IsOwner)
        {
            return Task.FromResult<OperationOutcome>(OperationOutcome.Denied());
        }

        var task = state.Tasks.SingleOrDefault(t => Text(t, "id") == taskId);
        if (task is null)
        {
            return Task.FromResult<OperationOutcome>(OperationOutcome.Missing());
        }

        if (Text(task, "status") is not ("pending" or "in_progress" or "rejected")
                    || task["extensionRequest"] is not JsonObject request || Text(request, "status") != "pending")
        {
            return Task.FromResult(Error(409, "Không có yêu cầu gia hạn đang chờ xem xét."));
        }

        request["status"] = "rejected";
        request["resolvedAt"] = Now;
        request["resolvedById"] = actor.UserId;
        RecordHistory(
            task,
            "extension_rejected",
            caller.DisplayName ?? "Owner",
            "Từ chối gia hạn và tự động gửi các kết quả đã kiểm kê.");
        var result = SubmitSnapshot(state, task, request["draft"] as JsonObject ?? new JsonObject(), true);
        if (result.StatusCode != 200)
        {
            return Task.FromResult(result);
        }

        return Task.FromResult<OperationOutcome>(OperationOutcome.Success(new
        {
            task,
            report = result.Data
        }));
    }, true);
    }

    public Task<OperationOutcome> Update(string taskId, JsonObject updates)
    {
        return store.Access<OperationOutcome>(async state =>
    {
        var task = state.Tasks.SingleOrDefault(t => Text(t, "id") == taskId);
        if (task is null)
        {
            return OperationOutcome.Missing();
        }

        if (!IsOwner && !Assigned(task))
        {
            return OperationOutcome.Denied();
        }

        var status = Text(task, "status");
        var requestedStatus = Text(updates, "status");
        var previousDeadline = Text(task, "deadline");
        DateTimeOffset? recheckDeadline = null;
        if (!string.IsNullOrEmpty(requestedStatus))
        {
            var valid = IsOwner
                ? status == "submitted" && (requestedStatus is "approved" or "rejected")
                : (status is "pending" or "rejected" or "in_progress") && requestedStatus == "in_progress";
            if (!valid)
            {
                return Error(409, "Trạng thái nhiệm vụ không cho phép thao tác này.");
            }

            if (requestedStatus == "rejected")
            {
                if (!TryDeadline(Text(updates, "deadline"), out var deadline) || deadline <= DateTimeOffset.UtcNow)
                {
                    return Error(400, "Vui lòng chọn hạn hoàn thành kiểm kê lại trong tương lai.");
                }

                var reason = Text(updates, "rejectionReason").Trim();
                if (reason.Length is 0 or > 500)
                {
                    return Error(400, "Vui lòng nhập lý do kiểm kê lại, tối đa 500 ký tự.");
                }

                recheckDeadline = deadline;
            }
        }
        if (updates.ContainsKey("deadline") && requestedStatus != "rejected")
        {
            if (!IsOwner)
            {
                return OperationOutcome.Denied();
            }

            if (status is "approved" or "completed" or "cancelled" or "canceled")
            {
                return Error(409, "Không thể gia hạn nhiệm vụ đã hoàn thành hoặc đã hủy.");
            }

            if (!TryDeadline(Text(updates, "deadline"), out var newDeadline))
            {
                return Error(400, "Thời hạn mới không hợp lệ.");
            }

            if (!TryDeadline(Text(task, "deadline"), out var oldDeadline) || newDeadline <= oldDeadline)
            {
                return Error(400, "Thời hạn mới phải sau thời hạn hiện tại.");
            }

            if (newDeadline < DateTimeOffset.UtcNow)
            {
                return Error(400, "Thời hạn mới không được nằm trong quá khứ.");
            }

            var reason = Text(updates, "extensionReason").Trim();
            if (string.IsNullOrWhiteSpace(reason))
            {
                return Error(400, "Vui lòng nhập lý do gia hạn.");
            }

            var ownerName = caller.DisplayName ?? $"Người dùng #{actor.UserId}";
            var extension = new JsonObject
            {
                ["id"] = Guid.NewGuid().ToString("N"),
                ["oldDeadline"] = Text(task, "deadline"),
                ["newDeadline"] = newDeadline.ToUniversalTime().ToString("O"),
                ["reason"] = reason,
                ["extendedAt"] = Now,
                ["extendedById"] = actor.UserId,
                ["extendedBy"] = ownerName
            };
            if (task["deadlineExtensions"] is not JsonArray extensions)
            {
                task["deadlineExtensions"] = extensions = new JsonArray();
            }

            extensions.Add(extension);
            task["deadline"] = newDeadline.ToUniversalTime().ToString("O");
            task["extendedAt"] = extension["extendedAt"]?.DeepClone();
            task["extendedBy"] = ownerName;
            task["extensionReason"] = reason;
            if (task["extensionRequest"] is JsonObject request && Text(request, "status") == "pending")
            {
                request["status"] = "approved";
                request["resolvedAt"] = Now;
                request["resolvedById"] = actor.UserId;
                request["newDeadline"] = Text(task, "deadline");
                extension["request"] = request.DeepClone();
            }
            RecordHistory(
                task,
                "deadline_extended",
                ownerName,
                $"Gia hạn từ {oldDeadline.ToOffset(TimeSpan.FromHours(7)):HH:mm dd/MM/yyyy} đến {newDeadline.ToOffset(TimeSpan.FromHours(7)):HH:mm dd/MM/yyyy}. Lý do: {reason}");
        }
        if (!string.IsNullOrEmpty(requestedStatus))
        {
            if (requestedStatus == "approved")
            {
                var submitted = state.Reports.SingleOrDefault(r => Text(r, "taskId") == taskId);
                if (submitted == null || actor.UserId == null)
                {
                    return Error(409, "Không tìm thấy báo cáo để duyệt.");
                }

                try
                {
                    // Re-normalize legacy reports at approval time too. Older saved
                    // drafts may have marked a displaced piano as absent with a
                    // one-step trace; the current reciprocal trace is now derivable.
                    var normalized = await new InventoryAuditLocationTrace(db).Normalize(task, submitted, true);
                    var applied = await new InventoryAuditStockUpdater(db).Apply(task, normalized, actor.UserId.Value);
                    submitted["instrumentResults"] = normalized["instrumentResults"]?.DeepClone();
                    InventoryAuditStockUpdater.Stamp(task, submitted, applied);
                }
                catch (InventoryAuditStockUpdater.StockConflict conflict) { db.ChangeTracker.Clear(); return Error(409, conflict.Message); }
                catch (InventoryAuditLocationTrace.TraceConflict conflict) { db.ChangeTracker.Clear(); return Error(409, conflict.Message); }
            }
            task["status"] = requestedStatus;
            var fields = IsOwner
                ? new[] { "completedAt", "approvedAt", "managerNotes", "appliedUpdates", "rejectedAt", "rejectionReason" }
                : Array.Empty<string>();
            foreach (var field in fields)
            {
                if (updates.ContainsKey(field))
                {
                    task[field] = updates[field]?.DeepClone();
                }
            }

            if (requestedStatus == "approved")
            {
                task["approvedBy"] = caller.DisplayName ?? "Owner";
                task["approvedAt"] = Now;
            }
            if (requestedStatus == "rejected")
            {
                task["rejectedBy"] = caller.DisplayName ?? "Owner";
                task["rejectedAt"] = Now;
                task["rejectionReason"] = Text(updates, "rejectionReason").Trim();
                task["deadline"] = recheckDeadline!.Value.ToUniversalTime().ToString("O");
                var recheck = new JsonObject
                {
                    ["id"] = Guid.NewGuid().ToString("N"),
                    ["oldDeadline"] = previousDeadline,
                    ["newDeadline"] = Text(task, "deadline"),
                    ["reason"] = Text(task, "rejectionReason"),
                    ["requestedAt"] = Now,
                    ["requestedById"] = actor.UserId,
                    ["requestedBy"] = Text(task, "rejectedBy"),
                    ["reportId"] = Text(task, "reportId")
                };
                if (task["recheckRequests"] is not JsonArray rechecks)
                {
                    task["recheckRequests"] = rechecks = new JsonArray();
                }

                rechecks.Add(recheck);
            }
            if (requestedStatus != status)
            {
                var name = IsOwner ? caller.DisplayName ?? $"Người dùng #{actor.UserId}" : Text(task, "staffName");
                var note = requestedStatus == "rejected" ? Text(task, "rejectionReason") : Text(task, "managerNotes");
                if (requestedStatus == "rejected")
                {
                    note += $" Hạn kiểm kê lại: {recheckDeadline!.Value.ToOffset(TimeSpan.FromHours(7)):HH:mm dd/MM/yyyy}.";
                }

                RecordHistory(task, requestedStatus, name, note, Text(task, "reportId"));
                if (requestedStatus is "approved" or "rejected")
                {
                    var report = state.Reports.SingleOrDefault(r => Text(r, "taskId") == taskId);
                    if (report != null)
                    {
                        report["review"] = new JsonObject
                        {
                            ["status"] = requestedStatus,
                            ["at"] = Now,
                            ["actorId"] = actor.UserId,
                            ["actorName"] = name,
                            ["note"] = requestedStatus == "rejected" ? Text(task, "rejectionReason") : note,
                            ["previousDeadline"] = previousDeadline,
                            ["deadline"] = Text(task, "deadline")
                        };
                    }
                }
            }
        }
        // Older receiving records may need live container details added before reporting.
        // Preserve the assigned scope and every original item; only append missing boxes.
        if (Assigned(task) && updates["items"] is JsonArray extras)
        {
            if (status is not ("pending" or "in_progress" or "rejected"))
            {
                return Error(409, "Nhiệm vụ đã gửi báo cáo.");
            }

            var locationIds = ((JsonArray)task["locations"]!)
                .OfType<JsonObject>()
                .Select(l => Id(l, "locationId"))
                .ToHashSet();
            var items = (JsonArray)task["items"]!;
            foreach (var extra in extras
                .OfType<JsonObject>()
                .Where(i => Text(i, "type") is "CONTAINER" or "SPARE_PART_CONTAINER" && locationIds.Contains(Id(i, "locationId"))))
            {
                if (!items.OfType<JsonObject>().Any(i => Text(i, "containerId") == Text(extra, "containerId")))
                {
                    items.Add(extra.DeepClone());
                }
            }

            task["itemCount"] = items.Count;
        }
        task["updatedAt"] = Now;
        StampOverdue(task);
        return OperationOutcome.Success(task);
    }, true);
    }

    public Task<OperationOutcome> Submit(string taskId, JsonObject input)
    {
        return store.Access<OperationOutcome>(async state =>
    {
        var task = state.Tasks.SingleOrDefault(t => Text(t, "id") == taskId);
        if (task is null)
        {
            return OperationOutcome.Missing();
        }

        if (!Assigned(task))
        {
            return OperationOutcome.Denied();
        }

        if (Text(task, "status") is not ("pending" or "in_progress" or "rejected"))
        {
            return Error(409, "Nhiệm vụ không còn chờ gửi kết quả.");
        }

        if (IsOverdue(task))
        {
            return Error(409, "Nhiệm vụ đã quá hạn. Vui lòng gửi lý do xin gia hạn và chờ Owner cập nhật thời hạn trước khi gửi kết quả.");
        }

        if (task["extensionRequest"] is JsonObject pending && Text(pending, "status") == "pending")
        {
            return Error(409, "Yêu cầu gia hạn đang chờ Owner xem xét.");
        }

        try
        {
            return SubmitSnapshot(state, task, await new InventoryAuditLocationTrace(db).Normalize(task, input, true));
        }
        catch (InventoryAuditLocationTrace.TraceConflict conflict) { return Error(400, conflict.Message); }
    }, true);
    }

    private OperationOutcome SubmitSnapshot(
        InventoryAuditState state,
        JsonObject task,
        JsonObject input,
        bool partial = false)
    {
        var taskId = Text(task, "id");
        var report = (JsonObject)input.DeepClone();
        var damaged = new JsonArray();
        var lost = new JsonArray();
        var misplaced = new JsonArray();
        var foundElsewhere = new JsonArray();
        foreach (var item in ((JsonArray)task["items"]!)
            .OfType<JsonObject>()
            .Where(i => Text(i, "type") == "INSTRUMENT"))
        {
            var id = item["instrumentId"]?.ToString() ?? Text(item, "id");
            var result = report["instrumentResults"]?[id] as JsonObject;
            var condition = result is null ? "" : Text(result, "conditionStatus");
            var trace = result?["locationTrace"] as JsonObject;
            if (partial && trace != null && Text(trace, "outcome") == "pending")
            {
                continue;
            }

            if (condition is not ("normal" or "wrong_location" or "damaged" or "lost"))
            {
                if (partial)
                {
                    continue;
                }

                return Error(400, "Vui lòng kiểm tra đầy đủ tình trạng đàn.");
            }
            var isNew = Text(item, "condition").Equals("New", StringComparison.OrdinalIgnoreCase) || Text(item, "condition").Contains("mới", StringComparison.OrdinalIgnoreCase);
            if (condition is "lost" or "wrong_location" || condition == "damaged" && isNew)
            {
                var detail = new JsonObject
                {
                    ["instrumentId"] = item["instrumentId"]?.DeepClone(),
                    ["inventoryNumber"] = Text(item, "inventoryNumber"),
                    ["serialNumber"] = Text(item, "serialNumber"),
                    ["name"] = Text(item, "name"),
                    ["originalCondition"] = Text(item, "condition"),
                    ["originalStatus"] = Text(item, "status"),
                    ["conditionStatus"] = condition,
                    ["isNewDamaged"] = condition == "damaged" && isNew,
                    ["isLost"] = condition == "lost",
                    ["note"] = result?["note"]?.DeepClone(),
                    ["locationCode"] = Text(item, "locationCode"),
                    ["rawItem"] = item.DeepClone()
                };
                if (trace != null)
                {
                    detail["locationTrace"] = trace.DeepClone();
                }

                if (condition == "wrong_location" && trace != null && Text(trace, "outcome") == "found")
                {
                    foundElsewhere.Add(detail);
                }
                else if (condition == "wrong_location")
                {
                    misplaced.Add(detail);
                }
                else if (condition == "lost")
                {
                    lost.Add(detail);
                }
                else
                {
                    damaged.Add(detail);
                }
            }
        }
        report["id"] = PianoBeauty.Domain.BusinessDocumentCode.Create("RP");
        report["taskId"] = taskId;
        report["taskTitle"] = Text(task, "title");
        report["submittedBy"] = Text(task, "staffName");
        report["submittedAt"] = Now;
        report["submittedById"] = Id(task, "staffId");
        report["isPartial"] = partial;
        if (partial)
        {
            report["autoSubmittedByOwnerId"] = actor.UserId;
        }
        else
        {
            report.Remove("autoSubmittedByOwnerId");
        }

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
        report["findings"] = new JsonObject
        {
            ["damagedCount"] = damaged.Count,
            ["newDamagedCount"] = damaged.Count,
            ["lostCount"] = lost.Count,
            ["damagedInstruments"] = damaged,
            ["lostInstruments"] = lost,
            ["wrongLocationCount"] = misplaced.Count,
            ["wrongLocationInstruments"] = misplaced,
            ["foundElsewhereCount"] = foundElsewhere.Count,
            ["foundElsewhereInstruments"] = foundElsewhere
        };
        state.Reports.RemoveAll(r => Text(r, "taskId") == taskId);
        state.Reports.Add(report);
        task["status"] = "submitted";
        task["submittedAt"] = Text(report, "submittedAt");
        task["updatedAt"] = Now;
        task["reportId"] = Text(report, "id");
        RecordHistory(
            task,
            "submitted",
            partial ? caller.DisplayName ?? "Owner" : Text(task, "staffName"),
            partial ? "Tự động gửi kết quả đã có sau khi từ chối gia hạn." : Text(report, "generalNote"),
                Text(report, "id"));
        task["findingsSummary"] = new JsonObject
        {
            ["damagedCount"] = damaged.Count,
            ["newDamagedCount"] = damaged.Count,
            ["lostCount"] = lost.Count,
            ["wrongLocationCount"] = misplaced.Count,
            ["foundElsewhereCount"] = foundElsewhere.Count
        };
        return OperationOutcome.Success(report);
    }

    public async Task<OperationOutcome> ItemHistory(string taskId, string itemKey, CancellationToken ct)
    {
        if (!IsOwner)
        {
            return OperationOutcome.Denied();
        }

        var item = await store.Access(state =>
                {
                    var task = state.Tasks.SingleOrDefault(t => Text(t, "id") == taskId);
                    var found = (task?["items"] as JsonArray)?.OfType<JsonObject>().FirstOrDefault(i =>
                        InventoryAuditItemHistory.Key(i) == itemKey);
                    return Task.FromResult(found?.DeepClone() as JsonObject);
                });
        if (item is null)
        {
            return OperationOutcome.Missing();
        }

        return OperationOutcome.Success(await new InventoryAuditItemHistory(db).Read(item, ct));
    }

    public Task<OperationOutcome> Delete(string taskId)
    {
        return store.Access<OperationOutcome>(state =>
    {
        if (!IsOwner)
        {
            return Task.FromResult<OperationOutcome>(OperationOutcome.Denied());
        }

        var task = state.Tasks.SingleOrDefault(t => Text(t, "id") == taskId);
        if (task is null)
        {
            return Task.FromResult<OperationOutcome>(OperationOutcome.Missing());
        }

        if (Text(task, "status") is not ("pending" or "rejected"))
        {
            return Task.FromResult(Error(409, "Chỉ có thể xóa nhiệm vụ đang chờ hoặc yêu cầu kiểm lại."));
        }

        state.Tasks.Remove(task);
        state.Reports.RemoveAll(r => Text(r, "taskId") == taskId);
        return Task.FromResult<OperationOutcome>(OperationOutcome.Success());
    }, true);
    }
}
