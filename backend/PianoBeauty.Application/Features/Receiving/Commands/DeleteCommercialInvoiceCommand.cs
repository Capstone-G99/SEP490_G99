using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.DTOs;

namespace PianoBeauty.Application.Features.Receiving.Commands;

public sealed record DeleteCommercialInvoiceCommand(string Id) : IRequest<bool>;

public sealed class DeleteCommercialInvoiceCommandHandler(IInboundDocumentRepository store)
    : IRequestHandler<DeleteCommercialInvoiceCommand, bool>
{
    public async Task<bool> Handle(DeleteCommercialInvoiceCommand request, CancellationToken ct)
    {
        var invoice = await store.FindInvoiceAsync(request.Id, ct);
        if (invoice == null)
        {
            return false;
        }

        store.RemoveInvoice(invoice);
        await store.SaveAsync(ct);
        return true;
    }
}
