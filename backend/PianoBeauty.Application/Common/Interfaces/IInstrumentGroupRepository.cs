using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IInstrumentGroupRepository
{
    Task<IReadOnlyList<Instrument>> GetPricedInstrumentsAsync(CancellationToken ct);
}
