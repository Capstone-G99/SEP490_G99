using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Roles.DTOs;

namespace PianoBeauty.Application.Features.Roles.Commands;

public sealed record UpdateRoleCommand(long Id, UpdateRoleDto Dto) : IRequest<Result<RoleDto>>;

public sealed class UpdateRoleCommandHandler : IRequestHandler<UpdateRoleCommand, Result<RoleDto>>
{
    private readonly IRoleRepository _roleRepository;

    public UpdateRoleCommandHandler(IRoleRepository roleRepository)
    {
        _roleRepository = roleRepository;
    }

    public async Task<Result<RoleDto>> Handle(
        UpdateRoleCommand request,
        CancellationToken cancellationToken)
    {
        var role = await _roleRepository.GetByIdAsync(request.Id, cancellationToken);
        if (role is null)
        {
            return Result<RoleDto>.Failure("Không tìm thấy role", 404);
        }

        var roleCode = request.Dto.RoleCode.Trim().ToUpperInvariant();
        if (!Domain.RoleCodes.IsSupportedForManagement(roleCode))
        {
            return Result<RoleDto>.Failure("Mã vai trò không được hỗ trợ", 400);
        }

        var roleName = request.Dto.RoleName.Trim();

        if (await _roleRepository.ExistsByCodeAsync(roleCode, request.Id, cancellationToken))
        {
            return Result<RoleDto>.Failure("Role code đã tồn tại", 409);
        }

        if (await _roleRepository.ExistsByNameAsync(roleName, request.Id, cancellationToken))
        {
            return Result<RoleDto>.Failure("Tên role đã tồn tại", 409);
        }

        role.RoleCode = roleCode;
        role.RoleName = roleName;
        role.Description = request.Dto.Description?.Trim();
        await _roleRepository.UpdateAsync(role, cancellationToken);

        return Result<RoleDto>.Success(RoleMappings.ToDto(role));
    }
}

public sealed class UpdateRoleCommandValidator : AbstractValidator<UpdateRoleCommand>
{
    public UpdateRoleCommandValidator()
    {
        RuleFor(request => request.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");

        RuleFor(request => request.Dto.RoleCode)
            .NotEmpty().WithMessage("Role code không được để trống")
            .MaximumLength(50).WithMessage("Role code không được vượt quá 50 ký tự")
            .Matches(@"^\s*[A-Za-z0-9_-]+\s*$").WithMessage("Role code chỉ được chứa chữ, số, gạch ngang hoặc gạch dưới");

        RuleFor(request => request.Dto.RoleName)
            .NotEmpty().WithMessage("Tên role không được để trống")
            .MaximumLength(100).WithMessage("Tên role không được vượt quá 100 ký tự");

        RuleFor(request => request.Dto.Description)
            .MaximumLength(500).WithMessage("Mô tả không được vượt quá 500 ký tự");
    }
}
