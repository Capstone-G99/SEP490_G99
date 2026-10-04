using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Roles.DTOs;

namespace PianoBeauty.Application.Features.Roles.Commands;

public sealed record UpdateRolePermissionsCommand(long Id, UpdateRolePermissionsDto Dto)
    : IRequest<Result<RoleDetailDto>>;

public sealed class UpdateRolePermissionsCommandHandler
    : IRequestHandler<UpdateRolePermissionsCommand, Result<RoleDetailDto>>
{
    private readonly IRoleRepository _roleRepository;
    private readonly IPermissionRepository _permissionRepository;

    public UpdateRolePermissionsCommandHandler(
        IRoleRepository roleRepository,
        IPermissionRepository permissionRepository)
    {
        _roleRepository = roleRepository;
        _permissionRepository = permissionRepository;
    }

    public async Task<Result<RoleDetailDto>> Handle(
        UpdateRolePermissionsCommand request,
        CancellationToken cancellationToken)
    {
        var role = await _roleRepository.GetByIdAsync(request.Id, cancellationToken);
        if (role is null)
        {
            return Result<RoleDetailDto>.Failure("Không tìm thấy role", 404);
        }

        var permissionIds = request.Dto.PermissionIds ?? [];
        if (!await _permissionRepository.AllExistAsync(permissionIds, cancellationToken))
        {
            return Result<RoleDetailDto>.Failure("Một hoặc nhiều permission không tồn tại", 404);
        }

        await _roleRepository.ReplacePermissionsAsync(request.Id, permissionIds, cancellationToken);
        var updatedRole = await _roleRepository.GetByIdAsync(request.Id, cancellationToken);
        var userCount = await _roleRepository.CountUsersAsync(request.Id, cancellationToken);

        return Result<RoleDetailDto>.Success(RoleMappings.ToDetailDto(updatedRole!, userCount));
    }
}

public sealed class UpdateRolePermissionsCommandValidator : AbstractValidator<UpdateRolePermissionsCommand>
{
    public UpdateRolePermissionsCommandValidator()
    {
        RuleFor(request => request.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");

        RuleFor(request => request.Dto.PermissionIds)
            .NotNull().WithMessage("Danh sách permission không được null")
            .Must(permissionIds => permissionIds is null || permissionIds.All(id => id > 0))
            .WithMessage("Permission ID phải lớn hơn 0");
    }
}
