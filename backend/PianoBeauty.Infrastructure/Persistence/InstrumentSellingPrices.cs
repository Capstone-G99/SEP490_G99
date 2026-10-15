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
        var modelIds = items.Select(i => i.ModelId).Distinct().ToArray();
        var prices = (await db.InstrumentSellingPriceGroups.AsNoTracking().Where(p => modelIds.Contains(p.ModelId)).ToListAsync(ct))
            .ToDictionary(p => (p.ModelId, p.Condition), p => p.SellingPrice);
        foreach (var item in items)
            item.SellingPrice = prices.TryGetValue((item.ModelId, InstrumentPricing.ConditionKey(item.Condition)), out var price) ? price : null;
    }
}
