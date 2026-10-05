using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Permissions.DTOs;

namespace PianoBeauty.Application.Features.Permissions.Queries;

public sealed record GetAllPermissionsQuery : IRequest<Result<IReadOnlyList<PermissionDto>>>;

public sealed class GetAllPermissionsQueryHandler
    : IRequestHandler<GetAllPermissionsQuery, Result<IReadOnlyList<PermissionDto>>>
{
    private readonly IPermissionRepository _permissionRepository;

    public GetAllPermissionsQueryHandler(IPermissionRepository permissionRepository)
    {
        _permissionRepository = permissionRepository;
    }

    public async Task<Result<IReadOnlyList<PermissionDto>>> Handle(
        GetAllPermissionsQuery request,
        CancellationToken cancellationToken)
    {
        var permissions = await _permissionRepository.GetAllAsync(cancellationToken);
        return Result<IReadOnlyList<PermissionDto>>.Success(
            permissions.Select(PermissionMappings.ToDto).ToList());
    }
}
