using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.InstrumentSellingPrices;

public sealed record GetSellingPricesQuery() : IRequest<OperationOutcome>;

public sealed class GetSellingPricesQueryHandler(IInstrumentSellingPricesRepository repository)
    : IRequestHandler<GetSellingPricesQuery, OperationOutcome>
{
    public Task<OperationOutcome> Handle(GetSellingPricesQuery request, CancellationToken cancellationToken)
    {
        return repository.GetPricesAsync(cancellationToken);
    }
}

public sealed record GetInstrumentPriceQuery(long InstrumentId) : IRequest<OperationOutcome>;

public sealed class GetInstrumentPriceQueryHandler(IInstrumentSellingPricesRepository repository)
    : IRequestHandler<GetInstrumentPriceQuery, OperationOutcome>
{
    public Task<OperationOutcome> Handle(GetInstrumentPriceQuery request, CancellationToken cancellationToken)
    {
        return repository.GetInstrumentPriceAsync(request.InstrumentId, cancellationToken);
    }
}
