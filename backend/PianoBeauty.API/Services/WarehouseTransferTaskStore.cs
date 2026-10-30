using System.Text.Json;

namespace PianoBeauty.API.Services;

// Shared by every authenticated session. Atomic replacement keeps a restart
// from leaving a partially written task file.
public sealed class WarehouseTransferTaskStore(IWebHostEnvironment environment)
{
    private readonly SemaphoreSlim gate = new(1, 1);
    private readonly string path = Path.Combine(environment.ContentRootPath, "App_Data", "warehouse-transfer-tasks.json");
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public async Task<T> Access<T>(Func<List<WarehouseTransferTask>, Task<T>> action, bool save = false)
    {
        await gate.WaitAsync();
        try
        {
            var tasks = File.Exists(path)
                ? JsonSerializer.Deserialize<List<WarehouseTransferTask>>(await File.ReadAllTextAsync(path), Json) ?? []
                : [];
            var result = await action(tasks);
            if (save)
            {
                Directory.CreateDirectory(Path.GetDirectoryName(path)!);
                var temporary = path + ".tmp";
                await File.WriteAllTextAsync(temporary, JsonSerializer.Serialize(tasks, Json));
                File.Move(temporary, path, true);
            }
            return result;
        }
        finally { gate.Release(); }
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
