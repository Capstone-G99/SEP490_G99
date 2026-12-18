using PianoBeauty.Application.Features.Inventory.DTOs;
using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class InventoryAuditStore(PianoBeautyDbContext db)
{
    // Requests use scoped DbContexts; serialize read/edit/save within this API.
    private static readonly SemaphoreSlim Gate = new(1, 1);
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public async Task<T> ReadAsync<T>(Func<InventoryAuditState, Task<T>> action, CancellationToken ct = default)
    {
        var stored = await db.InventoryAuditTasks.AsNoTracking().ToListAsync(ct);
        var state = new InventoryAuditState();
        foreach (var row in stored)
        {
            state.Tasks.Add(JsonNode.Parse(row.TaskJson)!.AsObject());
            state.Reports.AddRange(JsonSerializer.Deserialize<List<JsonObject>>(row.ReportsJson, Json) ?? []);
        }
        return await action(state);
    }

    public async Task<T> Access<T>(Func<InventoryAuditState, Task<T>> action, bool save = false)
    {
        await Gate.WaitAsync();
        try
        {
            var stored = await db.InventoryAuditTasks.AsNoTracking().ToListAsync();
            var state = new InventoryAuditState();
            foreach (var row in stored)
            {
                state.Tasks.Add(JsonNode.Parse(row.TaskJson)!.AsObject());
                state.Reports.AddRange(JsonSerializer.Deserialize<List<JsonObject>>(row.ReportsJson, Json) ?? []);
            }
            var result = await action(state);
            if (save)
            {
                // Stock approval can clear the shared change tracker, so track
                // task rows only after the action has finished updating stock.
                var rows = await db.InventoryAuditTasks.ToListAsync();
                var ids = state.Tasks.Select(t => Text(t, "id")).ToHashSet();
                db.InventoryAuditTasks.RemoveRange(rows.Where(r => !ids.Contains(r.TaskId)));
                foreach (var task in state.Tasks)
                {
                    var id = Text(task, "id");
                    var row = rows.SingleOrDefault(r => r.TaskId == id);
                    if (row is null)
                    {
                        row = new InventoryAuditTask { TaskId = id };
                        db.InventoryAuditTasks.Add(row);
                    }
                    row.Title = Text(task, "title");
                    row.StaffId = long.Parse(Text(task, "staffId"), CultureInfo.InvariantCulture);
                    row.CreatedById = long.Parse(Text(task, "createdById"), CultureInfo.InvariantCulture);
                    row.Status = Text(task, "status");
                    row.Deadline = Date(task, "deadline");
                    row.CreatedAt = Date(task, "createdAt");
                    row.UpdatedAt = Date(task, "updatedAt");
                    row.TaskJson = task.ToJsonString(Json);
                    row.ReportsJson = JsonSerializer.Serialize(state.Reports.Where(r => Text(r, "taskId") == id), Json);
                }
                await db.SaveChangesAsync();
            }
            return result;
        }
        finally { Gate.Release(); }
    }

    private static string Text(JsonObject value, string key)
    {
        return value[key]?.ToString() ?? "";
    }
    private static DateTime Date(JsonObject value, string key)
    {
        return DateTime.TryParse(
            Text(value, key),
        CultureInfo.InvariantCulture,
            DateTimeStyles.AdjustToUniversal | DateTimeStyles.AssumeUniversal,
            out var date)
        ? date : DateTime.UtcNow;
    }
}

public sealed class InventoryAuditState
{
    public List<JsonObject> Tasks { get; set; } = [];
    public List<JsonObject> Reports { get; set; } = [];
}
