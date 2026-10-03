using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Roles.DTOs;

namespace PianoBeauty.Application.Features.Roles.Queries;

public sealed record GetAllRolesQuery : IRequest<Result<IReadOnlyList<RoleDetailDto>>>;

public sealed class GetAllRolesQueryHandler
    : IRequestHandler<GetAllRolesQuery, Result<IReadOnlyList<RoleDetailDto>>>
{
    private readonly IRoleRepository _roleRepository;

    public GetAllRolesQueryHandler(IRoleRepository roleRepository)
    {
        _roleRepository = roleRepository;
    }

    public async Task<Result<IReadOnlyList<RoleDetailDto>>> Handle(
        GetAllRolesQuery request,
        CancellationToken cancellationToken)
    {
        var roles = await _roleRepository.GetAllAsync(cancellationToken);
        var roleDtos = new List<RoleDetailDto>(roles.Count);

        foreach (var role in roles)
        {
            var userCount = await _roleRepository.CountUsersAsync(role.RoleId, cancellationToken);
            roleDtos.Add(RoleMappings.ToDetailDto(role, userCount));
        }

        return Result<IReadOnlyList<RoleDetailDto>>.Success(roleDtos);
    }
}
