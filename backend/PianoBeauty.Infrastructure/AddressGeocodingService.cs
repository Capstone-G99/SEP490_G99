using Microsoft.Extensions.Configuration;
using PianoBeauty.Application.Features.Addresses;
using System.Globalization;
using System.Text.Json;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.Caching.Memory;

namespace PianoBeauty.Infrastructure;



public sealed class AddressGeocodingService : IAddressRepository, IDisposable
{
    private readonly IHttpClientFactory clients;
    private readonly Uri baseUri;
    private readonly string countryCode;
    private readonly TimeSpan minimumRequestInterval;
    private readonly MemoryCache cache = new(new MemoryCacheOptions { SizeLimit = 256 });
    private readonly SemaphoreSlim gate = new(1, 1);
    private DateTime nextRequestAt;

    public AddressGeocodingService(IHttpClientFactory clients, IConfiguration configuration)
    {
        this.clients = clients;
        baseUri = new Uri((configuration["Geocoding:BaseUrl"] ?? "https://photon.komoot.io").TrimEnd('/') + '/');
        if (baseUri.Scheme != Uri.UriSchemeHttps && !baseUri.IsLoopback)
        {
            throw new InvalidOperationException("Geocoding requires HTTPS or a local service.");
        }

        countryCode = configuration["Geocoding:CountryCode"] ?? "VN";
        var configuredInterval = configuration.GetValue<int?>("Geocoding:MinimumRequestIntervalMs") ?? 150;
        minimumRequestInterval = TimeSpan.FromMilliseconds(Math.Clamp(configuredInterval, 0, 5000));
    }

    public Task<AddressSuggestion[]> SearchAsync(string query, CancellationToken ct)
    {
        var parameters = new Dictionary<string, string?> { ["q"] = query.Trim(), ["limit"] = "6" };
        if (!string.IsNullOrWhiteSpace(countryCode))
        {
            parameters["countrycode"] = countryCode;
        }

        return FetchAsync(QueryHelpers.AddQueryString("api", parameters), ct);
    }

    public Task<AddressSuggestion[]> ReverseAsync(double latitude, double longitude, CancellationToken ct)
    {
        return FetchAsync(QueryHelpers.AddQueryString("reverse", new Dictionary<string, string?>
        {
            // Nearby points resolve to the same street address. Four decimals (roughly
            // 10 metres in Viet Nam) makes the cache useful while the exact coordinates
            // selected by the user are still retained and saved by the client.
            ["lat"] = latitude.ToString("F4", CultureInfo.InvariantCulture),
            ["lon"] = longitude.ToString("F4", CultureInfo.InvariantCulture),
            ["limit"] = "1",
        }), ct);
    }

    private async Task<AddressSuggestion[]> FetchAsync(string path, CancellationToken ct)
    {
        if (cache.TryGetValue<AddressSuggestion[]>(path, out var cached))
        {
            return cached!;
        }

        await gate.WaitAsync(ct);
        try
        {
            if (cache.TryGetValue<AddressSuggestion[]>(path, out cached))
            {
                return cached!;
            }

            var delay = nextRequestAt - DateTime.UtcNow;
            if (delay > TimeSpan.Zero)
            {
                await Task.Delay(delay, ct);
            }

            nextRequestAt = DateTime.UtcNow.Add(minimumRequestInterval);
            using var response = await clients.CreateClient("AddressGeocoding").GetAsync(new Uri(baseUri, path), ct);
            response.EnsureSuccessStatusCode();
            await using var stream = await response.Content.ReadAsStreamAsync(ct);
            using var json = await JsonDocument.ParseAsync(stream, cancellationToken: ct);
            var results = ParseFeatures(json.RootElement);
            cache.Set(
                path,
                results,
                new MemoryCacheEntryOptions { Size = 1, AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(10) });
            return results;
        }
        finally { gate.Release(); }
    }

    public static AddressSuggestion[] ParseFeatures(JsonElement root)
    {
        if (root.ValueKind != JsonValueKind.Object || !root.TryGetProperty("features", out var features) || features.ValueKind != JsonValueKind.Array)
        {
            return [];
        }

        var results = new List<AddressSuggestion>();
        foreach (var feature in features.EnumerateArray())
        {
            if (feature.ValueKind != JsonValueKind.Object || !feature.TryGetProperty("geometry", out var geometry) || geometry.ValueKind != JsonValueKind.Object
                || !geometry.TryGetProperty("coordinates", out var coordinates) || coordinates.ValueKind != JsonValueKind.Array
                || coordinates.GetArrayLength() < 2 || coordinates[0].ValueKind != JsonValueKind.Number || coordinates[1].ValueKind != JsonValueKind.Number
                || !coordinates[0].TryGetDouble(out var lon) || !coordinates[1].TryGetDouble(out var lat)
                || !double.IsFinite(lat) || !double.IsFinite(lon) || lat is < -90 or > 90 || lon is < -180 or > 180
                || !feature.TryGetProperty("properties", out var properties) || properties.ValueKind != JsonValueKind.Object)
            {
                continue;
            }

            string? Text(string key) => properties.TryGetProperty(key, out var value) && value.ValueKind is JsonValueKind.String or JsonValueKind.Number
                            ? value.ToString().Trim() : null;
            var street = string.Join(' ', new[] { Text("housenumber"), Text("street") }.Where(value => !string.IsNullOrWhiteSpace(value)));
            var label = string.Join(", ", new[] { Text("name"), street, Text("district"), Text("city"), Text("county"), Text("state"), Text("country") }
                .Where(value => !string.IsNullOrWhiteSpace(value))
                    .Distinct(StringComparer.OrdinalIgnoreCase));
            if (string.IsNullOrWhiteSpace(label))
            {
                continue;
            }

            if (label.Length > 1000)
            {
                label = label[..1000];
            }

            var id = $"{Text("osm_type")}:{Text("osm_id")}:{lat.ToString("F6", CultureInfo.InvariantCulture)}:{lon.ToString("F6", CultureInfo.InvariantCulture)}";
            results.Add(new(id, label, lat, lon));
        }
        return results.DistinctBy(item => item.Id).Take(6).ToArray();
    }

    public void Dispose()
    {
        cache.Dispose();
        gate.Dispose();
    }
}
