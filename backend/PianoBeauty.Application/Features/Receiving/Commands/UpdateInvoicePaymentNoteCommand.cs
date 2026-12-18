using MediatR;
using Mapster;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.DTOs;

namespace PianoBeauty.Application.Features.Receiving.Commands;

public sealed record UpdateInvoicePaymentNoteCommand(string Id, string? Note) : IRequest<CommercialInvoiceDto?>;

public sealed class UpdateInvoicePaymentNoteCommandHandler(IInboundDocumentRepository store)
    : IRequestHandler<UpdateInvoicePaymentNoteCommand, CommercialInvoiceDto?>
{
    public async Task<CommercialInvoiceDto?> Handle(UpdateInvoicePaymentNoteCommand request, CancellationToken ct)
    {
        var invoice = await store.FindInvoiceAsync(request.Id, ct);
        if (invoice == null)
        {
            return null;
        }

        invoice.PaymentNoteJson = request.Note;
        invoice.UpdatedAt = DateTime.UtcNow;
        await store.SaveAsync(ct);
        return invoice.Adapt<CommercialInvoiceDto>();
    }
}
