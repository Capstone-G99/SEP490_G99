using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

public static class InstrumentSellingPrices
{
    public static bool IsValidPrice(decimal? price)
    {
        return price.HasValue && price.Value >= 0
        && price.Value <= 9999999999999999.99m && decimal.Round(price.Value, 2) == price.Value;
    }

    public static async Task ApplyAsync(
        PianoBeautyDbContext db,
        IEnumerable<Instrument> instruments,
        CancellationToken ct = default)
    {
        var items = instruments.ToList();
        if (items.Count == 0)
        {
            return;
        }

        var modelIds = items.Select(item => item.ModelId).Distinct().ToList();
        var groups = (await db.InstrumentSellingPriceGroups
            .AsNoTracking()
            .Where(group => modelIds.Contains(group.ModelId))
                .ToListAsync(ct))
            .ToDictionary(group => (group.ModelId, InstrumentPricing.ConditionKey(group.Condition)), group => group.SellingPrice);
        var ids = items
            .Where(item => item.InstrumentId > 0)
            .Select(item => item.InstrumentId)
            .Distinct()
            .ToList();
        var overrides = ids.Count == 0 ? new Dictionary<long, decimal>()
            : await db.InstrumentSellingPriceOverrides
                .AsNoTracking()
                .Where(price => ids.Contains(price.InstrumentId))
                .ToDictionaryAsync(price => price.InstrumentId, price => price.SellingPrice, ct);
        foreach (var item in items)
        {
            item.GroupSellingPrice = groups.TryGetValue((item.ModelId, InstrumentPricing.ConditionKey(item.Condition)), out var shared) ? shared : null;
            item.SellingPriceOverride = overrides.TryGetValue(item.InstrumentId, out var individual) ? individual : null;
            item.SellingPrice = item.SellingPriceOverride ?? item.GroupSellingPrice;
        }
    }
}
