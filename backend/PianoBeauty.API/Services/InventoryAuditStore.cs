using System.Text.Json;
using System.Text.Json.Nodes;

namespace PianoBeauty.API.Services;

public sealed class InventoryAuditStore(IWebHostEnvironment environment)
{
    private readonly SemaphoreSlim gate = new(1, 1);
    private readonly string path = Path.Combine(environment.ContentRootPath, "App_Data", "inventory-audit.json");
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public async Task<T> Access<T>(Func<InventoryAuditState, Task<T>> action, bool save = false)
    {
        await gate.WaitAsync();
        try
        {
            var state = File.Exists(path)
                ? JsonSerializer.Deserialize<InventoryAuditState>(await File.ReadAllTextAsync(path), Json) ?? new()
                : new InventoryAuditState();
            var result = await action(state);
            if (save)
            {
                Directory.CreateDirectory(Path.GetDirectoryName(path)!);
                await File.WriteAllTextAsync(path + ".tmp", JsonSerializer.Serialize(state, Json));
                File.Move(path + ".tmp", path, true);
            }
            return result;
        }
        finally { gate.Release(); }
    }
}

public sealed class InventoryAuditState
{
    public List<JsonObject> Tasks { get; set; } = [];
    public List<JsonObject> Reports { get; set; } = [];
}
