using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.DTOs;

namespace PianoBeauty.Application.Features.Receiving.Commands;

public sealed record ClearInboundWorkflowCommand() : IRequest<(int deletedContracts, int deletedInvoices, int deletedReceivings, int detachedReturns, int deletedInstruments, int deletedTransactions)>;

public sealed class ClearInboundWorkflowCommandHandler(IInboundDocumentRepository store)
    : IRequestHandler<ClearInboundWorkflowCommand, (int deletedContracts, int deletedInvoices, int deletedReceivings, int detachedReturns, int deletedInstruments, int deletedTransactions)>
{
    public async Task<(int deletedContracts, int deletedInvoices, int deletedReceivings, int detachedReturns, int deletedInstruments, int deletedTransactions)> Handle(ClearInboundWorkflowCommand request, CancellationToken ct)
    {
        return await store.ClearWorkflowAsync(ct);
    }
}
