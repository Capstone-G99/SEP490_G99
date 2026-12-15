using MediatR;
using Mapster;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.DTOs;

namespace PianoBeauty.Application.Features.Receiving.Queries;

public sealed record ListInboundContractsQuery() : IRequest<List<SalesContractDto>>;

public sealed class ListInboundContractsQueryHandler(IInboundDocumentRepository store)
    : IRequestHandler<ListInboundContractsQuery, List<SalesContractDto>>
{
    public async Task<List<SalesContractDto>> Handle(ListInboundContractsQuery request, CancellationToken ct)
    {
        var entities = await store.ListContractsAsync(ct);
        return entities.Adapt<List<SalesContractDto>>();
    }
}
