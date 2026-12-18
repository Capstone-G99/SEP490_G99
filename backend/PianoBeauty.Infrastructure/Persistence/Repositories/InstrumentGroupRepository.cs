using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class InstrumentGroupRepository(PianoBeautyDbContext db) : IInstrumentGroupRepository
{
    public async Task<IReadOnlyList<Instrument>> GetPricedInstrumentsAsync(CancellationToken ct)
    {
        var unconfirmed = InstrumentRepository.UnconfirmedLocations(db);
        var instruments = await db.Instruments
            .AsNoTracking()
            .Include(i => i.Model)
                .ThenInclude(model => model.Brand)
            .Where(i => i.Status != "Sold" && i.Status != "Lost"
                && i.Status != "Scrapped" && i.Status != "Dispatching")
            .Where(i => i.LocationId.HasValue || !unconfirmed.Any(entry => entry.InstrumentId == i.InstrumentId))
            .ToListAsync(ct);

        await InstrumentSellingPrices.ApplyAsync(db, instruments, ct);
        return instruments;
    }
}
