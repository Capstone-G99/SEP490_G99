using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.DTOs;

namespace PianoBeauty.Application.Features.Receiving.Commands;

public sealed record DeleteAccessoryCommand(long Id) : IRequest<bool>;

public sealed class DeleteAccessoryCommandHandler(IAccessoryRepository store)
    : IRequestHandler<DeleteAccessoryCommand, bool>
{
    public async Task<bool> Handle(DeleteAccessoryCommand request, CancellationToken ct)
    {
        var item = await store.GetByIdAsync(request.Id, ct);
        if (item == null)
        {
            return false;
        }

        await store.RemoveAsync(item, ct);
        return true;
    }
}
