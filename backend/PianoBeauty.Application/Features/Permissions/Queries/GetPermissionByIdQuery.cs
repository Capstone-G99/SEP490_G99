using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Permissions.DTOs;

namespace PianoBeauty.Application.Features.Permissions.Queries;

public sealed record GetPermissionByIdQuery(long Id) : IRequest<Result<PermissionDetailDto>>;

public sealed class GetPermissionByIdQueryHandler
    : IRequestHandler<GetPermissionByIdQuery, Result<PermissionDetailDto>>
{
    private readonly IPermissionRepository _permissionRepository;

    public GetPermissionByIdQueryHandler(IPermissionRepository permissionRepository)
    {
        _permissionRepository = permissionRepository;
    }

    public async Task<Result<PermissionDetailDto>> Handle(
        GetPermissionByIdQuery request,
        CancellationToken cancellationToken)
    {
        var permission = await _permissionRepository.GetByIdAsync(request.Id, cancellationToken);
        if (permission is null)
        {
            return Result<PermissionDetailDto>.Failure("Không tìm thấy permission", 404);
        }

        var roleCount = await _permissionRepository.CountRolesAsync(request.Id, cancellationToken);
        return Result<PermissionDetailDto>.Success(
            PermissionMappings.ToDetailDto(permission, roleCount));
    }
}
