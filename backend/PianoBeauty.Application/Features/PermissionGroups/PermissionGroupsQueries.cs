using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.PermissionGroups;

public sealed record GetPermissionGroupsQuery() : IRequest<OperationOutcome>;

public sealed class GetPermissionGroupsQueryHandler(IPermissionGroupsRepository repository)
    : IRequestHandler<GetPermissionGroupsQuery, OperationOutcome>
{
    public Task<OperationOutcome> Handle(GetPermissionGroupsQuery request, CancellationToken cancellationToken)
    {
        return repository.GetAllAsync(cancellationToken);
    }
}
