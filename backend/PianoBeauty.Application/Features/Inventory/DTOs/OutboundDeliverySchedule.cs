using System.Globalization;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Inventory.DTOs;

public static class OutboundDeliverySchedule
{
    private const string Section = "EXPECTED_DELIVERY_DATE";

    public static DateTime? Read(OutboundOrder order)
    {
        var stored = OutboundOrderWorkflowSection.Read(order.WorkflowData, Section);
        if (stored is not null)
        {
            return DateTime.TryParseExact(
                stored,
                "O",
                CultureInfo.InvariantCulture,
                        DateTimeStyles.RoundtripKind,
                            out var date) ? date : null;
        }

        // Older handovers used the exact creation timestamp when no date was selected.
        return order.OutboundDate == default || order.OutboundDate == order.CreatedAt
            ? null : order.OutboundDate;
    }

    public static void Write(OutboundOrder order, DateTime? date)
    {
        // Keep an explicit empty value so a cleared date never falls back to the legacy date.
        order.WorkflowData = OutboundOrderWorkflowSection.Write(
            order.WorkflowData,
            Section,
            date?.ToString("O", CultureInfo.InvariantCulture) ?? "null");
    }
}

internal static class OutboundOrderWorkflowSection
{
    private static (int Start, int End, int ContentStart) Find(string text, string section)
    {
        var startTag = $"[{section}:";
        var endTag = $":{section}]";
        var start = text.IndexOf(startTag, StringComparison.Ordinal);
        var contentStart = start + startTag.Length;
        var end = start < 0 ? -1 : text.IndexOf(endTag, contentStart, StringComparison.Ordinal);
        return (start, end, contentStart);
    }

    internal static string? Read(string? workflowData, string section)
    {
        if (workflowData is null)
        {
            return null;
        }

        var (_, end, contentStart) = Find(workflowData, section);
        return end < 0 ? null : workflowData[contentStart..end];
    }

    internal static string Write(string? workflowData, string section, string? content)
    {
        var text = workflowData ?? string.Empty;
        var (start, end, _) = Find(text, section);
        if (end >= 0)
        {
            text = text.Remove(start, end + section.Length + 2 - start).Trim();
        }

        if (string.IsNullOrWhiteSpace(content))
        {
            return text;
        }

        var block = $"[{section}:{content}:{section}]";
        return string.IsNullOrWhiteSpace(text) ? block : $"{text}\n{block}";
    }
}
