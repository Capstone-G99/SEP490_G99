using PianoBeauty.Application.Features.Receiving.Queries;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class ExchangeRateRepository : IExchangeRateRepository
{
    public async Task<object> GetAsync(string baseCur, string targetCur, string? date)
    {
        try
        {
            using var client = new HttpClient { Timeout = TimeSpan.FromSeconds(5) };
            if (!string.IsNullOrWhiteSpace(date))
            {
                var cleanDate = date.Trim();
                if (cleanDate.Length >= 10)
                {
                    cleanDate = cleanDate[..10];
                }

                try
                {
                    var histUrl = $"https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@{cleanDate}/v1/currencies/{baseCur.ToLower()}.json";
                    var histRes = await client.GetStringAsync(histUrl);
                    using var histDoc = System.Text.Json.JsonDocument.Parse(histRes);
                    if (histDoc.RootElement.TryGetProperty(baseCur.ToLower(), out var baseEl) &&
                        baseEl.TryGetProperty(targetCur.ToLower(), out var targetEl))
                    {
                        var rate = targetEl.GetDecimal();
                        return new
                        {
                            baseCurrency = baseCur,
                            targetCurrency = targetCur,
                            rate,
                            source = "jsdelivr-currency-api",
                            date = cleanDate,
                            updatedAt = DateTime.UtcNow
                        };
                    }
                }
                catch { /* fallback to latest */ }
            }

            var res = await client.GetStringAsync($"https://open.er-api.com/v6/latest/{baseCur}");
            using var doc = System.Text.Json.JsonDocument.Parse(res);
            if (doc.RootElement.TryGetProperty("rates", out var rates) &&
                rates.TryGetProperty(targetCur, out var rateEl))
            {
                var rate = rateEl.GetDecimal();
                return new
                {
                    baseCurrency = baseCur,
                    targetCurrency = targetCur,
                    rate,
                    source = "open.er-api.com",
                    updatedAt = DateTime.UtcNow
                };
            }
        }
        catch
        {
            // fallback
        }

        return new
        {
            baseCurrency = baseCur,
            targetCurrency = targetCur,
            rate = 165.0m,
            source = "default",
            updatedAt = DateTime.UtcNow
        };
    }
}
