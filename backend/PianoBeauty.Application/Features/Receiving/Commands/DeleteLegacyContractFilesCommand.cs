using MediatR;
using PianoBeauty.Application.Common.Interfaces;

namespace PianoBeauty.Application.Features.Receiving.Commands;

public sealed record DeleteLegacyContractFilesCommand : IRequest<int>;

public sealed class DeleteLegacyContractFilesCommandHandler(IInboundFileRepository files)
    : IRequestHandler<DeleteLegacyContractFilesCommand, int>
{
    public Task<int> Handle(
        DeleteLegacyContractFilesCommand request,
        CancellationToken cancellationToken)
    {
        return Task.FromResult(files.DeleteLegacyContractFiles());
    }
}
