using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.InstrumentSellingPrices;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IInstrumentSellingPricesRepository
{
    Task<OperationOutcome> GetPricesAsync(CancellationToken ct);
    Task<OperationOutcome> SetPriceAsync(PriceInput input, CancellationToken ct);
    Task<OperationOutcome> GetInstrumentPriceAsync(long instrumentId, CancellationToken ct);
    Task<OperationOutcome> SetInstrumentPriceAsync(long instrumentId, InstrumentPriceInput input, CancellationToken ct);
    Task<OperationOutcome> ResetInstrumentPriceAsync(long instrumentId, CancellationToken ct);
}
