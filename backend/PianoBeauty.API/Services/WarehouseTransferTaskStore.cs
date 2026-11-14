using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.Services;

// Shared by every authenticated session. Atomic replacement keeps a restart
// from leaving a partially written task file.
public sealed class WarehouseTransferTaskStore(PianoBeautyDbContext db, IWebHostEnvironment environment)
{
    private static readonly SemaphoreSlim Gate = new(1, 1);
    private const string StateKey = "warehouse-transfer-tasks";
    private readonly string legacyPath = Path.Combine(environment.ContentRootPath, "App_Data", "warehouse-transfer-tasks.json");
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public async Task<T> Access<T>(Func<List<WarehouseTransferTask>, Task<T>> action, bool save = false)
    {
        await Gate.WaitAsync();
        try
        {
            var record = await db.OperationalStates.SingleOrDefaultAsync(x => x.StateKey == StateKey);
            var tasks = record is not null
                ? JsonSerializer.Deserialize<List<WarehouseTransferTask>>(record.PayloadJson, Json) ?? []
                : File.Exists(legacyPath)
                    ? JsonSerializer.Deserialize<List<WarehouseTransferTask>>(await File.ReadAllTextAsync(legacyPath), Json) ?? []
                    : [];
            var result = await action(tasks);
            if (save || record is null)
            {
                if (record is null)
                {
                    record = new OperationalState { StateKey = StateKey };
                    db.OperationalStates.Add(record);
                }
                else if (db.Entry(record).State == EntityState.Detached)
                {
                    db.OperationalStates.Attach(record);
                }
                record.PayloadJson = JsonSerializer.Serialize(tasks, Json);
                record.Revision++;
                record.UpdatedAt = DateTime.UtcNow;
                await db.SaveChangesAsync();
            }
            return result;
        }
        finally { Gate.Release(); }
    }
}

public sealed class WarehouseTransferTask
{
    public string TaskId { get; set; } = "";
    public string Type { get; set; } = "LIQUIDATION_TRANSFER";
    public string TypeLabel { get; set; } = "Điều chuyển thanh lý";
    public long InstrumentId { get; set; }
    public string InventoryNumber { get; set; } = "";
    public string SerialNumber { get; set; } = "";
    public string InstrumentName { get; set; } = "";
    public long? FromLocationId { get; set; }
    public string FromLocationLabel { get; set; } = "";
    public long ToLocationId { get; set; }
    public string ToLocationLabel { get; set; } = "";
    public string ToLocationCode { get; set; } = "";
    public long AssignedStaffId { get; set; }
    public string AssignedStaffName { get; set; } = "";
    public string AssignedStaffUsername { get; set; } = "";
    public long AssignedById { get; set; }
    public string AssignedBy { get; set; } = "";
    public DateTime AssignedAt { get; set; }
    public string Status { get; set; } = "Pending";
    public string Notes { get; set; } = "";
    public string PreviousStatus { get; set; } = "";
    public string PreviousCondition { get; set; } = "";
    public long? PreviousLocationId { get; set; }
    public DateTime? CompletedAt { get; set; }
    public long? CompletedByStaffId { get; set; }
    public string? CompletedBy { get; set; }
    public string? CompletionNotes { get; set; }
    public DateTime? CancelledAt { get; set; }
    public string? CancelledBy { get; set; }
    public bool ServerBacked => true;
}
