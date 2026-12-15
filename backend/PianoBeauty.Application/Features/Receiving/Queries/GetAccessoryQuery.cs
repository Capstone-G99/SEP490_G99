using MediatR;
using Mapster;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.DTOs;

namespace PianoBeauty.Application.Features.Receiving.Queries;

public sealed record GetAccessoryQuery(long Id) : IRequest<AccessoryDto?>;

public sealed class GetAccessoryQueryHandler(IAccessoryRepository store)
    : IRequestHandler<GetAccessoryQuery, AccessoryDto?>
{
    public async Task<AccessoryDto?> Handle(GetAccessoryQuery request, CancellationToken ct)
    {
        var item = await store.GetWithLocationAsync(request.Id, ct);
        return item?.Adapt<AccessoryDto>();
    }
}
