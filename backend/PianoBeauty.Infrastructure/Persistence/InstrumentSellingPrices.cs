using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

public static class InstrumentSellingPrices
{
    public static async Task ApplyAsync(PianoBeautyDbContext db, IEnumerable<Instrument> instruments, CancellationToken ct = default)
    {
        var items = instruments.ToList();
        if (items.Count == 0) return;

        // Selling prices are no longer stored in InstrumentSellingPriceGroups.
        // Keep the projection stable for API consumers without querying the
        // removed table; a missing configured price is represented by null.
        foreach (var item in items)
            item.SellingPrice = null;

        await Task.CompletedTask;
    }
}
