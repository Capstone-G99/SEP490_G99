using PianoBeauty.Application.Features.Inventory.DTOs;
using Microsoft.AspNetCore.Hosting;
using System.Data;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

// Shared by every authenticated session. Atomic replacement keeps a restart
// from leaving a partially written task file.
public sealed class WarehouseTransferTaskStore(PianoBeautyDbContext db, IWebHostEnvironment environment)
{
    private static readonly SemaphoreSlim Gate = new(1, 1);
    private const string StateKey = "warehouse-transfer-tasks";
    private readonly string legacyPath = Path.Combine(environment.ContentRootPath, "App_Data", "warehouse-transfer-tasks.json");
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public async Task<T> ReadAsync<T>(
        Func<List<WarehouseTransferTask>, Task<T>> action,
        CancellationToken ct = default)
    {
        var record = await db.OperationalStates
            .AsNoTracking()
            .SingleOrDefaultAsync(x => x.StateKey == StateKey, ct);
        var tasks = record is not null
            ? JsonSerializer.Deserialize<List<WarehouseTransferTask>>(record.PayloadJson, Json) ?? []
            : File.Exists(legacyPath)
                ? JsonSerializer.Deserialize<List<WarehouseTransferTask>>(await File.ReadAllTextAsync(legacyPath, ct), Json) ?? []
                : [];
        return await action(tasks);
    }

    public async Task<T> Access<T>(
        Func<List<WarehouseTransferTask>, Task<T>> action,
        bool save = false,
        bool atomic = false,
            CancellationToken ct = default)
    {
        await Gate.WaitAsync(ct);
        try
        {
            if (!atomic || !db.Database.IsRelational())
            {
                return await AccessCore(action, save, ct);
            }

            return await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
                        {
                            db.ChangeTracker.Clear();
                            await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);
                            var result = await AccessCore(action, save, ct);
                            await transaction.CommitAsync(ct);
                            return result;
                        });
        }
        finally { Gate.Release(); }
    }

    private async Task<T> AccessCore<T>(
        Func<List<WarehouseTransferTask>, Task<T>> action,
        bool save,
        CancellationToken ct)
    {
        var record = await db.OperationalStates
            .AsTracking()
            .SingleOrDefaultAsync(x => x.StateKey == StateKey, ct);
        var tasks = record is not null
            ? JsonSerializer.Deserialize<List<WarehouseTransferTask>>(record.PayloadJson, Json) ?? []
            : File.Exists(legacyPath)
                ? JsonSerializer.Deserialize<List<WarehouseTransferTask>>(await File.ReadAllTextAsync(legacyPath, ct), Json) ?? []
                : [];
        var result = await action(tasks);
        if (save || record is null)
        {
            if (record is null)
            {
                record = new OperationalState { StateKey = StateKey };
                db.OperationalStates.Add(record);
            }
            record.PayloadJson = JsonSerializer.Serialize(tasks, Json);
            record.Revision++;
            record.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync(ct);
        }
        return result;
    }
}

public sealed class WarehouseTransferTask
{
    public const string ArrangementType = "WAREHOUSE_ARRANGEMENT";
    public string TaskId { get; set; } = "";
    public string Type { get; set; } = "LIQUIDATION_TRANSFER";
    public string TypeLabel { get; set; } = "Điều chuyển thanh lý";
    public long InstrumentId
    {
        get; set;
    }
    public string InventoryNumber { get; set; } = "";
    public string SerialNumber { get; set; } = "";
    public string InstrumentName { get; set; } = "";
    public long? FromLocationId
    {
        get; set;
    }
    public string FromLocationLabel { get; set; } = "";
    public long ToLocationId
    {
        get; set;
    }
    public string ToLocationLabel { get; set; } = "";
    public string ToLocationCode { get; set; } = "";
    public long AssignedStaffId
    {
        get; set;
    }
    public string AssignedStaffName { get; set; } = "";
    public string AssignedStaffUsername { get; set; } = "";
    public long AssignedById
    {
        get; set;
    }
    public string AssignedBy { get; set; } = "";
    public DateTime AssignedAt
    {
        get; set;
    }
    public DateTimeOffset? Deadline
    {
        get; set;
    }
    public string? ArrangementMode
    {
        get; set;
    }
    public string? RequestId
    {
        get; set;
    }
    public List<WarehouseArrangementMove> Moves { get; set; } = [];
    public string Status { get; set; } = "Pending";
    public string Notes { get; set; } = "";
    public string PreviousStatus { get; set; } = "";
    public string PreviousCondition { get; set; } = "";
    public long? PreviousLocationId
    {
        get; set;
    }
    public DateTime? CompletedAt
    {
        get; set;
    }
    public long? CompletedByStaffId
    {
        get; set;
    }
    public string? CompletedBy
    {
        get; set;
    }
    public string? CompletionNotes
    {
        get; set;
    }
    public DateTime? CancelledAt
    {
        get; set;
    }
    public string? CancelledBy
    {
        get; set;
    }
    public bool ServerBacked => true;
}
