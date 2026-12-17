using MediatR;

namespace PianoBeauty.Application.Features.Receiving.Queries;

public interface IExchangeRateRepository
{
    Task<object> GetAsync(string baseCurrency, string targetCurrency, string? date);
}

public sealed record GetExchangeRateQuery(string BaseCurrency, string TargetCurrency, string? Date) : IRequest<object>;

public sealed class GetExchangeRateQueryHandler(IExchangeRateRepository rates)
    : IRequestHandler<GetExchangeRateQuery, object>
{
    public Task<object> Handle(GetExchangeRateQuery request, CancellationToken cancellationToken)
    {
        return rates.GetAsync(request.BaseCurrency, request.TargetCurrency, request.Date);
    }
}
