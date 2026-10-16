using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

public static class InstrumentSellingPrices
{
    public static async Task ApplyAsync(PianoBeautyDbContext db, IEnumerable<Instrument> instruments, CancellationToken ct = default)
    {
        var items = instruments.ToList();
        if (items.Count == 0) return;
        // Keep this as a List so EF Core binds List<T>.Contains. With newer .NET
        // runtimes an array may bind to MemoryExtensions.Contains(ReadOnlySpan<T>),
        // which EF Core 8 cannot evaluate while extracting query parameters.
        var modelIds = items.Select(i => i.ModelId).Distinct().ToList();
        var prices = (await db.InstrumentSellingPriceGroups.AsNoTracking().Where(p => modelIds.Contains(p.ModelId)).ToListAsync(ct))
            .ToDictionary(p => (p.ModelId, p.Condition), p => p.SellingPrice);
        foreach (var item in items)
            item.SellingPrice = prices.TryGetValue((item.ModelId, InstrumentPricing.ConditionKey(item.Condition)), out var price) ? price : null;
    }
}
