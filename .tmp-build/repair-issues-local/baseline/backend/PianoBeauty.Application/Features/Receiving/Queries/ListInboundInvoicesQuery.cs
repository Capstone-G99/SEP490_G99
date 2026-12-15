using MediatR;
using Mapster;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.DTOs;

namespace PianoBeauty.Application.Features.Receiving.Queries;

public sealed record ListInboundInvoicesQuery(string? ContractNo, bool NewestFirst) : IRequest<List<CommercialInvoiceDto>>;

public sealed class ListInboundInvoicesQueryHandler(IInboundDocumentRepository store)
    : IRequestHandler<ListInboundInvoicesQuery, List<CommercialInvoiceDto>>
{
    public async Task<List<CommercialInvoiceDto>> Handle(ListInboundInvoicesQuery request, CancellationToken ct)
    {
        var entities = await store.ListInvoicesAsync(request.ContractNo, request.NewestFirst, ct);
        return entities.Adapt<List<CommercialInvoiceDto>>();
    }
}
