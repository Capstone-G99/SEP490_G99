
namespace PianoBeauty.Application.Features.InstrumentSellingPrices;

public record PriceInput(
    long ModelId,
    string Condition,
    decimal? Price,
    long? BrandId = null);

public record InstrumentPriceInput(decimal? Price);
