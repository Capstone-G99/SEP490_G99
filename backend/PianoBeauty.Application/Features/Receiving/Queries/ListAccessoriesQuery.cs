using MediatR;
using Mapster;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.DTOs;

namespace PianoBeauty.Application.Features.Receiving.Queries;

public sealed record ListAccessoriesQuery(string? Search, string? Category, long? LocationId) : IRequest<List<AccessoryDto>>;

public sealed class ListAccessoriesQueryHandler(IAccessoryRepository store)
    : IRequestHandler<ListAccessoriesQuery, List<AccessoryDto>>
{
    public async Task<List<AccessoryDto>> Handle(ListAccessoriesQuery request, CancellationToken ct)
    {
        var items = await store.ListAsync(request.Search, request.Category, request.LocationId, ct);
        return items.Adapt<List<AccessoryDto>>();
    }
}
