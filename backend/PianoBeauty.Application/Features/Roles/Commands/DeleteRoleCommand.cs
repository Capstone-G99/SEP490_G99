using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.Roles.Commands;

public sealed record DeleteRoleCommand(long Id) : IRequest<Result>;

public sealed class DeleteRoleCommandHandler : IRequestHandler<DeleteRoleCommand, Result>
{
    private readonly IRoleRepository _roleRepository;

    public DeleteRoleCommandHandler(IRoleRepository roleRepository)
    {
        _roleRepository = roleRepository;
    }

    public async Task<Result> Handle(
        DeleteRoleCommand request,
        CancellationToken cancellationToken)
    {
        var role = await _roleRepository.GetByIdAsync(request.Id, cancellationToken);
        if (role is null)
        {
            return Result.Failure("Không tìm thấy role", 404);
        }

        if (string.Equals(role.RoleCode, "ADMIN", StringComparison.OrdinalIgnoreCase))
        {
            return Result.Failure("Không thể xóa vai trò quản trị viên", 409);
        }

        var userCount = await _roleRepository.CountUsersAsync(request.Id, cancellationToken);
        if (userCount > 0)
        {
            return Result.Failure("Không thể xóa role đang được gán cho user", 409);
        }

        await _roleRepository.DeleteAsync(role, cancellationToken);
        return Result.Success(204);
    }
}

public sealed class DeleteRoleCommandValidator : AbstractValidator<DeleteRoleCommand>
{
    public DeleteRoleCommandValidator()
    {
        RuleFor(request => request.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");
    }
}
