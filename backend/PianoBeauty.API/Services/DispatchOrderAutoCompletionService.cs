using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.Services;

public static class DispatchOrderCompletionPolicy
{
    public static DateOnly WarrantyExpirationDate(DateTime completedAtUtc) =>
        DateOnly.FromDateTime(completedAtUtc).AddYears(2);

    public static JsonObject? ReadSection(string? remarks, string tag)
    {
        var startTag = $"[{tag}:";
        var start = remarks?.IndexOf(startTag, StringComparison.Ordinal) ?? -1;
        if (start < 0) return null;
        start += startTag.Length;
        var end = remarks!.IndexOf($":{tag}]", start, StringComparison.Ordinal);
        if (end < 0) return null;
        try { return JsonNode.Parse(remarks[start..end]) as JsonObject; }
        catch (JsonException) { return null; }
    }

    public static DateTime? CustomerReceivedAt(string? remarks)
    {
        var value = ReadSection(remarks, "DELIVERY_INFO")?["customerReceivedAt"]?.ToString();
        return DateTimeOffset.TryParse(value, CultureInfo.InvariantCulture,
            DateTimeStyles.AssumeUniversal, out var timestamp) ? timestamp.UtcDateTime : null;
    }

    public static DateTime? Deadline(string? remarks)
    {
        var receivedAt = CustomerReceivedAt(remarks);
        return receivedAt <= DateTime.MaxValue.AddDays(-7) ? receivedAt?.AddDays(7) : null;
    }

    public static bool CanRequestReturn(string? remarks, DateTime utcNow) =>
        CustomerReceivedAt(remarks) is { } receivedAt && receivedAt <= utcNow
        && Deadline(remarks) is { } deadline && utcNow < deadline;

    public static bool CanCompletePartialReturn(DispatchOrder dispatch)
    {
        var returned = ReadSection(dispatch.OutboundOrder.WorkflowData, "DIRECT_RETURN");
        var issued = dispatch.OutboundOrder.Items.Where(item => !item.ReplacedByItemId.HasValue
            && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true
            && (item.WasIssued || item.Status == "pass")).ToList();
        return dispatch.Status == "Returned" && returned?["status"]?.ToString() == "Completed"
            && returned["isPartial"]?.ToString().Equals("true", StringComparison.OrdinalIgnoreCase) == true
            && returned["previousDispatchStatus"]?.ToString() != "Delivered"
            && issued.Any(item => item.Notes?.Contains("[CUSTOMER_RETURN_RECEIVED]", StringComparison.Ordinal) == true)
            && issued.Any(item => item.Notes?.Contains("[CUSTOMER_RETURN_RECEIVED]", StringComparison.Ordinal) != true);
    }

    public static bool HasBlockingAfterSales(string? remarks)
    {
        // An unfinished or malformed after-sales record must not be auto-closed.
        var returned = ReadSection(remarks, "DIRECT_RETURN");
        if (remarks?.Contains("[DIRECT_RETURN:", StringComparison.Ordinal) == true
            && returned?["status"]?.ToString() != "Cancelled"
            && !(returned?["status"]?.ToString() == "Completed"
                && returned["isPartial"]?.ToString().Equals("true", StringComparison.OrdinalIgnoreCase) == true)) return true;
        var repair = ReadSection(remarks, "ON_SITE_REPAIR");
        if (remarks?.Contains("[ON_SITE_REPAIR:", StringComparison.Ordinal) != true) return false;
        if (repair == null) return true;
        if (repair["status"]?.ToString() == "Cancelled") return false;
        return repair["status"]?.ToString() != "Approved"
            || (repair["repairResult"]?.ToString() != "Repaired"
                && !(repair["repairResult"]?.ToString() == "Unrepairable"
                    && !string.IsNullOrWhiteSpace(repair["liquidationStoredAt"]?.ToString()))
                && !(returned?["status"]?.ToString() == "Cancelled"
                    && repair["repairResult"]?.ToString() == "Unrepairable"))
            || (repair["hasSurplusParts"]?.ToString().Equals("true", StringComparison.OrdinalIgnoreCase) == true
                && repair["sparePartsReturned"]?.ToString().Equals("true", StringComparison.OrdinalIgnoreCase) != true);
    }
}

public sealed class DispatchOrderAutoCompletionService(
    IServiceScopeFactory scopeFactory, ILogger<DispatchOrderAutoCompletionService> logger, NotificationChangeFeed notifications) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMinutes(1));
        do
        {
            try
            {
                await using var scope = scopeFactory.CreateAsyncScope();
                var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
                if (await CompleteDueOrdersAsync(db, DateTime.UtcNow, stoppingToken) > 0) notifications.Publish();
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { return; }
            catch (Exception exception) { logger.LogError(exception, "Cannot auto-complete expired dispatch orders."); }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    public static async Task<int> CompleteDueOrdersAsync(PianoBeautyDbContext db, DateTime utcNow, CancellationToken ct)
    {
        var candidates = await db.DispatchOrders.AsNoTracking()
            .Where(d => d.Status == "Delivering" || d.Status == "Returned")
            .Select(d => new { d.DispatchOrderId, d.OutboundOrder.WorkflowData }).ToListAsync(ct);
        var completed = 0;
        foreach (var candidate in candidates)
        {
            if (DispatchOrderCompletionPolicy.Deadline(candidate.WorkflowData) is not { } deadline || deadline > utcNow) continue;
            try
            {
                await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
                {
                    await using var transaction = await db.Database.BeginTransactionAsync(ct);
                    db.ChangeTracker.Clear();
                    var dispatch = await db.DispatchOrders.Include(d => d.OutboundOrder)
                        .ThenInclude(o => o.Items).ThenInclude(i => i.Instrument)
                        .SingleOrDefaultAsync(d => d.DispatchOrderId == candidate.DispatchOrderId, ct);
                    if (dispatch is null || (dispatch.Status != "Delivering" && !DispatchOrderCompletionPolicy.CanCompletePartialReturn(dispatch))
                        || DispatchOrderCompletionPolicy.Deadline(dispatch.OutboundOrder.WorkflowData) is not { } currentDeadline
                        || currentDeadline > utcNow || DispatchOrderCompletionPolicy.HasBlockingAfterSales(dispatch.OutboundOrder.WorkflowData)) return;
                    var order = dispatch.OutboundOrder;
                    var issued = order.Items.Where(i => !i.ReplacedByItemId.HasValue
                        && (i.Notes == null || !i.Notes.Contains("[REMOVED_FROM_HANDOVER]"))
                        && i.Notes?.Contains("[CUSTOMER_RETURN_RECEIVED]", StringComparison.Ordinal) != true
                        && (i.WasIssued || i.Status == "pass")).ToList();
                    if (issued.Count == 0 || issued.Any(i => i.Instrument.Status != "Dispatching")) return;
                    var receivedAt = DispatchOrderCompletionPolicy.CustomerReceivedAt(order.WorkflowData)!.Value;
                    var previousStatus = dispatch.Status;
                    dispatch.Status = "Delivered"; dispatch.DeliveredAt = receivedAt;
                    dispatch.UpdatedAt = utcNow; dispatch.Revision++;
                    order.Status = "Completed"; order.DeliveredAt = receivedAt;
                    order.UpdatedAt = utcNow; order.Revision++;
                    foreach (var item in issued)
                    {
                        item.Instrument.Status = InventoryLifecycle.NormalizeCondition(item.IssuedCondition ?? item.Instrument.Condition) == "Unrepairable" ? "Scrapped" : "Sold";
                        item.Instrument.WarrantyExpirationDate = DispatchOrderCompletionPolicy.WarrantyExpirationDate(utcNow);
                        item.Instrument.UpdatedAt = utcNow;
                    }
                    db.BusinessAuditEntries.Add(new BusinessAuditEntry
                    {
                        EntityType = "DispatchOrder", EntityId = dispatch.DispatchOrderId, Action = "AutoCompleteAfter7Days",
                        BeforeValue = previousStatus, AfterValue = $"Delivered; Completed; receivedAt={receivedAt:O}; autoCompletedAt={utcNow:O}",
                        // The audit schema requires a user FK; identify the order creator and distinguish the system action explicitly.
                        PerformedBy = order.CreatedBy, OccurredAt = utcNow
                    });
                    await db.SaveChangesAsync(ct);
                    await transaction.CommitAsync(ct);
                    completed++;
                });
            }
            catch (DbUpdateConcurrencyException) { db.ChangeTracker.Clear(); }
        }
        return completed;
    }
}
