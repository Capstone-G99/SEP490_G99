using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.DTOs;

namespace PianoBeauty.Application.Features.Receiving.Commands;

public sealed record DeleteSalesContractCommand(string Id) : IRequest<bool>;

public sealed class DeleteSalesContractCommandHandler(IInboundDocumentRepository store)
    : IRequestHandler<DeleteSalesContractCommand, bool>
{
    public async Task<bool> Handle(DeleteSalesContractCommand request, CancellationToken ct)
    {
        return await store.DeleteContractAsync(request.Id, ct);
    }
}
