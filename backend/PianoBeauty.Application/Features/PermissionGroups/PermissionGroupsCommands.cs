using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.PermissionGroups;

public sealed record CreatePermissionGroupCommand(PermissionGroupRequest Request) : IRequest<OperationOutcome>;

public sealed class CreatePermissionGroupCommandHandler(IPermissionGroupsRepository repository)
    : IRequestHandler<CreatePermissionGroupCommand, OperationOutcome>
{
    public Task<OperationOutcome> Handle(CreatePermissionGroupCommand request, CancellationToken cancellationToken)
    {
        return repository.CreateAsync(request.Request, cancellationToken);
    }
}

public sealed record UpdatePermissionGroupCommand(long Id, PermissionGroupRequest Request) : IRequest<OperationOutcome>;

public sealed class UpdatePermissionGroupCommandHandler(IPermissionGroupsRepository repository)
    : IRequestHandler<UpdatePermissionGroupCommand, OperationOutcome>
{
    public Task<OperationOutcome> Handle(UpdatePermissionGroupCommand request, CancellationToken cancellationToken)
    {
        return repository.UpdateAsync(request.Id, request.Request, cancellationToken);
    }
}

public sealed record DeletePermissionGroupCommand(long Id) : IRequest<OperationOutcome>;

public sealed class DeletePermissionGroupCommandHandler(IPermissionGroupsRepository repository)
    : IRequestHandler<DeletePermissionGroupCommand, OperationOutcome>
{
    public Task<OperationOutcome> Handle(DeletePermissionGroupCommand request, CancellationToken cancellationToken)
    {
        return repository.DeleteAsync(request.Id, cancellationToken);
    }
}
