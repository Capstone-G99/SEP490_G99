using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.Services;

public sealed class InventoryAuditStore(PianoBeautyDbContext db, IWebHostEnvironment environment)
{
    private static readonly SemaphoreSlim Gate = new(1, 1);
    private const string StateKey = "inventory-audit";
    private readonly string legacyPath = Path.Combine(environment.ContentRootPath, "App_Data", "inventory-audit.json");
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public async Task<T> Access<T>(Func<InventoryAuditState, Task<T>> action, bool save = false)
    {
        await Gate.WaitAsync();
        try
        {
            var record = await db.OperationalStates.SingleOrDefaultAsync(x => x.StateKey == StateKey);
            var state = record is not null
                ? JsonSerializer.Deserialize<InventoryAuditState>(record.PayloadJson, Json) ?? new()
                : File.Exists(legacyPath)
                    ? JsonSerializer.Deserialize<InventoryAuditState>(await File.ReadAllTextAsync(legacyPath), Json) ?? new()
                    : new InventoryAuditState();
            var result = await action(state);
            if (save || record is null)
            {
                if (record is null)
                {
                    record = new OperationalState { StateKey = StateKey };
                    db.OperationalStates.Add(record);
                }
                else if (db.Entry(record).State == EntityState.Detached)
                {
                    // Stock reconciliation deliberately clears its change tracker.
                    // Reattach the state row before persisting the stamped report.
                    db.OperationalStates.Attach(record);
                }
                record.PayloadJson = JsonSerializer.Serialize(state, Json);
                record.Revision++;
                record.UpdatedAt = DateTime.UtcNow;
                await db.SaveChangesAsync();
            }
            return result;
        }
        finally { Gate.Release(); }
    }
}

public sealed class InventoryAuditState
{
    public List<JsonObject> Tasks { get; set; } = [];
    public List<JsonObject> Reports { get; set; } = [];
}
