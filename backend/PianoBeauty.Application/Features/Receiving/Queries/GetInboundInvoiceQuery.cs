using MediatR;
using Mapster;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.DTOs;

namespace PianoBeauty.Application.Features.Receiving.Queries;

public sealed record GetInboundInvoiceQuery(string Id) : IRequest<CommercialInvoiceDto?>;

public sealed class GetInboundInvoiceQueryHandler(IInboundDocumentRepository store)
    : IRequestHandler<GetInboundInvoiceQuery, CommercialInvoiceDto?>
{
    public async Task<CommercialInvoiceDto?> Handle(GetInboundInvoiceQuery request, CancellationToken ct)
    {
        var entity = await store.FindInvoiceAsync(request.Id, ct);
        return entity?.Adapt<CommercialInvoiceDto>();
    }
}
