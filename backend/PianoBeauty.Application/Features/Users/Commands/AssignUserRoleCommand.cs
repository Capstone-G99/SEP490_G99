using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Users.DTOs;

namespace PianoBeauty.Application.Features.Users.Commands;

public sealed record AssignUserRoleCommand(long Id, AssignUserRoleDto Dto) : IRequest<Result<UserDto>>;

public sealed class AssignUserRoleCommandHandler : IRequestHandler<AssignUserRoleCommand, Result<UserDto>>
{
    private readonly IUserRepository _userRepository;
    private readonly IRoleRepository _roleRepository;

    public AssignUserRoleCommandHandler(
        IUserRepository userRepository,
        IRoleRepository roleRepository)
    {
        _userRepository = userRepository;
        _roleRepository = roleRepository;
    }

    public async Task<Result<UserDto>> Handle(
        AssignUserRoleCommand request,
        CancellationToken cancellationToken)
    {
        var user = await _userRepository.GetByIdAsync(request.Id, cancellationToken);
        if (user is null)
        {
            return Result<UserDto>.Failure("Không tìm thấy user", 404);
        }

        var role = await _roleRepository.GetByIdAsync(request.Dto.RoleId, cancellationToken);
        if (role is null)
        {
            return Result<UserDto>.Failure("Không tìm thấy role", 404);
        }

        user.RoleId = role.RoleId;
        user.Role = role;
        await _userRepository.UpdateAsync(user, cancellationToken);

        return Result<UserDto>.Success(UserMappings.ToDto(user));
    }
}

public sealed class AssignUserRoleCommandValidator : AbstractValidator<AssignUserRoleCommand>
{
    public AssignUserRoleCommandValidator()
    {
        RuleFor(request => request.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");

        RuleFor(request => request.Dto.RoleId)
            .GreaterThan(0).WithMessage("Role không hợp lệ");
    }
}
