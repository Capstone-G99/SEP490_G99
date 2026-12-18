using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.Infrastructure.Persistence;

public static class DispatchOrderCompletionPolicy
{
    public static DateOnly WarrantyExpirationDate(DateTime completedAtUtc)
    {
        return DateOnly.FromDateTime(completedAtUtc).AddYears(2);
    }

    public static JsonObject? ReadSection(string? remarks, string tag)
    {
        var startTag = $"[{tag}:";
        var start = remarks?.IndexOf(startTag, StringComparison.Ordinal) ?? -1;
        if (start < 0)
        {
            return null;
        }

        start += startTag.Length;
        var end = remarks!.IndexOf($":{tag}]", start, StringComparison.Ordinal);
        if (end < 0)
        {
            return null;
        }

        try
        {
            return JsonNode.Parse(remarks[start..end]) as JsonObject;
        }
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

    public static bool CanRequestReturn(string? remarks, DateTime utcNow)
    {
        return CustomerReceivedAt(remarks) is { } receivedAt && receivedAt <= utcNow
        && Deadline(remarks) is { } deadline && utcNow < deadline;
    }

    public static bool CanCompletePartialReturn(DispatchOrder dispatch)
    {
        var returned = ReadSection(dispatch.OutboundOrder.WorkflowData, "DIRECT_RETURN");
        var issued = dispatch.OutboundOrder.Items
            .Where(item => !item.ReplacedByItemId.HasValue
            && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true
            && (item.WasIssued || item.Status == "pass"))
                .ToList();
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
                && returned["isPartial"]?.ToString().Equals("true", StringComparison.OrdinalIgnoreCase) == true))
        {
            return true;
        }

        var repair = ReadSection(remarks, "ON_SITE_REPAIR");
        if (remarks?.Contains("[ON_SITE_REPAIR:", StringComparison.Ordinal) != true)
        {
            return false;
        }

        if (repair == null)
        {
            return true;
        }

        if (repair["status"]?.ToString() == "Cancelled")
        {
            return false;
        }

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
