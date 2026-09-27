using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.Permissions.Commands;

public sealed record DeletePermissionCommand(long Id) : IRequest<Result>;

public sealed class DeletePermissionCommandHandler : IRequestHandler<DeletePermissionCommand, Result>
{
    private readonly IPermissionRepository _permissionRepository;

    public DeletePermissionCommandHandler(IPermissionRepository permissionRepository)
    {
        _permissionRepository = permissionRepository;
    }

    public async Task<Result> Handle(
        DeletePermissionCommand request,
        CancellationToken cancellationToken)
    {
        var permission = await _permissionRepository.GetByIdAsync(request.Id, cancellationToken);
        if (permission is null)
        {
            return Result.Failure("Không tìm thấy permission", 404);
        }

        var roleCount = await _permissionRepository.CountRolesAsync(request.Id, cancellationToken);
        if (roleCount > 0)
        {
            return Result.Failure("Không thể xóa permission đang được gán cho role", 409);
        }

        await _permissionRepository.DeleteAsync(permission, cancellationToken);
        return Result.Success(204);
    }
}

public sealed class DeletePermissionCommandValidator : AbstractValidator<DeletePermissionCommand>
{
    public DeletePermissionCommandValidator()
    {
        RuleFor(request => request.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");
    }
}
