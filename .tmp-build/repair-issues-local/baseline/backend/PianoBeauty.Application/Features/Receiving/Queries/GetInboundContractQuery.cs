using MediatR;
using Mapster;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.DTOs;

namespace PianoBeauty.Application.Features.Receiving.Queries;

public sealed record GetInboundContractQuery(string Id) : IRequest<SalesContractDto?>;

public sealed class GetInboundContractQueryHandler(IInboundDocumentRepository store)
    : IRequestHandler<GetInboundContractQuery, SalesContractDto?>
{
    public async Task<SalesContractDto?> Handle(GetInboundContractQuery request, CancellationToken ct)
    {
        var entity = await store.FindContractAsync(request.Id, ct);
        return entity?.Adapt<SalesContractDto>();
    }
}
