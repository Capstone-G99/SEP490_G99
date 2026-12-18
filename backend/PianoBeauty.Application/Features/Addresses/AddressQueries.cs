using MediatR;

namespace PianoBeauty.Application.Features.Addresses;

public record AddressSuggestion(
    string Id,
    string Label,
    double Latitude,
    double Longitude);

public interface IAddressRepository
{
    Task<AddressSuggestion[]> SearchAsync(string query, CancellationToken cancellationToken);
    Task<AddressSuggestion[]> ReverseAsync(double latitude, double longitude, CancellationToken cancellationToken);
}

public sealed record SearchAddressesQuery(string SearchText) : IRequest<AddressSuggestion[]>;
public sealed record ReverseAddressQuery(double Latitude, double Longitude) : IRequest<AddressSuggestion?>;

public sealed class SearchAddressesQueryHandler(IAddressRepository addresses)
    : IRequestHandler<SearchAddressesQuery, AddressSuggestion[]>
{
    public Task<AddressSuggestion[]> Handle(SearchAddressesQuery request, CancellationToken cancellationToken)
    {
        return addresses.SearchAsync(request.SearchText, cancellationToken);
    }
}

public sealed class ReverseAddressQueryHandler(IAddressRepository addresses)
    : IRequestHandler<ReverseAddressQuery, AddressSuggestion?>
{
    public async Task<AddressSuggestion?> Handle(ReverseAddressQuery request, CancellationToken cancellationToken)
    {
        var results = await addresses.ReverseAsync(request.Latitude, request.Longitude, cancellationToken);
        return results.FirstOrDefault();
    }
}
