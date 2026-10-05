using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Roles.DTOs;

namespace PianoBeauty.Application.Features.Roles.Queries;

public sealed record GetRoleByIdQuery(long Id) : IRequest<Result<RoleDetailDto>>;

public sealed class GetRoleByIdQueryHandler : IRequestHandler<GetRoleByIdQuery, Result<RoleDetailDto>>
{
    private readonly IRoleRepository _roleRepository;

    public GetRoleByIdQueryHandler(IRoleRepository roleRepository)
    {
        _roleRepository = roleRepository;
    }

    public async Task<Result<RoleDetailDto>> Handle(
        GetRoleByIdQuery request,
        CancellationToken cancellationToken)
    {
        var role = await _roleRepository.GetByIdAsync(request.Id, cancellationToken);
        if (role is null)
        {
            return Result<RoleDetailDto>.Failure("Không tìm thấy role", 404);
        }

        var userCount = await _roleRepository.CountUsersAsync(request.Id, cancellationToken);
        return Result<RoleDetailDto>.Success(RoleMappings.ToDetailDto(role, userCount));
    }
}
