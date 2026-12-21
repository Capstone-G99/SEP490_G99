using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Roles.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Roles.Commands;

public sealed record CreateRoleCommand(CreateRoleDto Dto) : IRequest<Result<RoleDto>>;

public sealed class CreateRoleCommandHandler : IRequestHandler<CreateRoleCommand, Result<RoleDto>>
{
    private readonly IRoleRepository _roleRepository;

    public CreateRoleCommandHandler(IRoleRepository roleRepository)
    {
        _roleRepository = roleRepository;
    }

    public async Task<Result<RoleDto>> Handle(
        CreateRoleCommand request,
        CancellationToken cancellationToken)
    {
        var roleCode = request.Dto.RoleCode.Trim().ToUpperInvariant();
        if (!Domain.RoleCodes.IsSupportedForManagement(roleCode))
        {
            return Result<RoleDto>.Failure("Mã vai trò không được hỗ trợ", 400);
        }

        var roleName = request.Dto.RoleName.Trim();

        if (await _roleRepository.ExistsByCodeAsync(roleCode, cancellationToken: cancellationToken))
        {
            return Result<RoleDto>.Failure("Role code đã tồn tại", 409);
        }

        if (await _roleRepository.ExistsByNameAsync(roleName, cancellationToken: cancellationToken))
        {
            return Result<RoleDto>.Failure("Tên role đã tồn tại", 409);
        }

        var role = await _roleRepository.AddAsync(new Role
        {
            RoleCode = roleCode,
            RoleName = roleName,
            Description = request.Dto.Description?.Trim()
        }, cancellationToken);

        return Result<RoleDto>.Success(RoleMappings.ToDto(role), 201);
    }
}

public sealed class CreateRoleCommandValidator : AbstractValidator<CreateRoleCommand>
{
    public CreateRoleCommandValidator()
    {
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
