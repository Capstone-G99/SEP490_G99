using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Domain;

public static class InventoryLifecycle
{
    public static string NormalizeCondition(string? value)
    {
        return value?.Trim().ToLowerInvariant() switch
        {
            "new" or "mới" or "tốt" or "good" => "New",
            "repaired" or "đã sửa chữa" => "Repaired",
            "unrepairable" or "không thể sửa chữa" => "Unrepairable",
            "used" or "old" or "cũ" or "đã qua sử dụng" or "đàn cũ" => "Used",
            _ => value?.Trim() ?? "Used"
        };
    }

    public static bool CanIssue(Instrument instrument)
    {
        return instrument.LocationId.HasValue && (
            (NormalizeCondition(instrument.Condition) == "Unrepairable" && (instrument.Status is "PendingDisposal" or "Chờ thanh lý"))
            || ((instrument.Status is "Available" or "Repaired" or "Có sẵn" or "Đã sửa chữa" or "Out-for-repair" or "Chờ sửa chữa" or "Chưa sửa chữa" or null or "") && (NormalizeCondition(instrument.Condition) is "New" or "Repaired"))
            || (NormalizeCondition(instrument.Condition) == "Used" && instrument.Status is not ("Sold" or "Lost" or "Scrapped" or "Dispatching" or "Reserved" or "AwaitingRestock" or "PendingInspection" or "Under-repair" or "Đang sửa chữa" or "under-repair"))
        );
    }

    public static bool CanIssue(Instrument instrument, bool liquidation)
    {
        return instrument.LocationId.HasValue && (liquidation
            ? NormalizeCondition(instrument.Condition) == "Unrepairable" && (instrument.Status is "PendingDisposal" or "Chờ thanh lý")
            : (instrument.Status is "Available" or "Repaired" or "Có sẵn" or "Đã sửa chữa" or "Out-for-repair" or "Chờ sửa chữa" or "Chưa sửa chữa" or null or "") && (NormalizeCondition(instrument.Condition) is "New" or "Repaired")
                || (NormalizeCondition(instrument.Condition) == "Used" && instrument.Status is not ("Sold" or "Lost" or "Scrapped" or "Dispatching" or "Reserved" or "AwaitingRestock" or "PendingInspection" or "Under-repair" or "Đang sửa chữa" or "under-repair")));
    }

    public static bool IsLostReport(string? value)
    {
        return value?.Trim().ToLowerInvariant() is "missing" or "lost" or "thiếu" or "bị mất";
    }
    public static bool IsDamageReport(string? value)
    {
        return value?.Trim().ToLowerInvariant() is "damaged" or "scratched" or "hư hỏng" or "trầy xước";
    }

    public static string? GetReplacementGroup(Instrument instrument, bool reservedForOrder = false)
    {
        return NormalizeCondition(instrument.Condition) switch
        {
            "New" => "New",
            "Repaired" => "Repaired",
            "Unrepairable" => "Unrepairable",
            "Used" when instrument.Status is "Repaired" or "Đã sửa chữa"
                || (reservedForOrder && (instrument.Status is "Reserved" or "Chờ xuất")) => "Repaired",
            "Used" => "Used",
            _ => null
        };
    }

    public static Instrument? FindFifoViolation(
        IEnumerable<Instrument> inventory,
        IEnumerable<Instrument> selected,
        bool? liquidation = null)
    {
        var stock = inventory.ToList();
        foreach (var group in selected.GroupBy(i => (i.ModelId, NormalizeCondition(i.Condition))))
        {
            var ids = group.Select(i => i.InstrumentId).ToHashSet();
            var expected = stock
                .Where(i => i.ModelId == group.Key.ModelId && NormalizeCondition(i.Condition) == group.Key.Item2 && (liquidation.HasValue ? CanIssue(i, liquidation.Value) : CanIssue(i)))
                .OrderBy(i => i.ReceivedAt ?? i.CreatedAt)
                    .ThenBy(i => i.InstrumentId)
                    .Take(ids.Count);
            var older = expected.FirstOrDefault(i => !ids.Contains(i.InstrumentId));
            if (older != null)
            {
                return older;
            }
        }
        return null;
    }
}
