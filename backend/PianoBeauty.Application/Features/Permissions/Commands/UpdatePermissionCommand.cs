using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Permissions.DTOs;

namespace PianoBeauty.Application.Features.Permissions.Commands;

public sealed record UpdatePermissionCommand(long Id, UpdatePermissionDto Dto)
    : IRequest<Result<PermissionDto>>;

public sealed class UpdatePermissionCommandHandler
    : IRequestHandler<UpdatePermissionCommand, Result<PermissionDto>>
{
    private readonly IPermissionRepository _permissionRepository;

    public UpdatePermissionCommandHandler(IPermissionRepository permissionRepository)
    {
        _permissionRepository = permissionRepository;
    }

    public async Task<Result<PermissionDto>> Handle(
        UpdatePermissionCommand request,
        CancellationToken cancellationToken)
    {
        var permission = await _permissionRepository.GetByIdAsync(request.Id, cancellationToken);
        if (permission is null)
        {
            return Result<PermissionDto>.Failure("Không tìm thấy permission", 404);
        }

        var code = request.Dto.PermissionCode.Trim().ToLowerInvariant();
        var name = request.Dto.PermissionName.Trim();

        if (await _permissionRepository.ExistsByCodeAsync(code, request.Id, cancellationToken))
        {
            return Result<PermissionDto>.Failure("Permission code đã tồn tại", 409);
        }

        if (await _permissionRepository.ExistsByNameAsync(name, request.Id, cancellationToken))
        {
            return Result<PermissionDto>.Failure("Tên permission đã tồn tại", 409);
        }

        permission.PermissionCode = code;
        permission.PermissionName = name;
        permission.Description = request.Dto.Description?.Trim();
        await _permissionRepository.UpdateAsync(permission, cancellationToken);

        return Result<PermissionDto>.Success(PermissionMappings.ToDto(permission));
    }
}

public sealed class UpdatePermissionCommandValidator : AbstractValidator<UpdatePermissionCommand>
{
    public UpdatePermissionCommandValidator()
    {
        RuleFor(request => request.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");

        RuleFor(request => request.Dto.PermissionCode)
            .NotEmpty().WithMessage("Permission code không được để trống")
            .MaximumLength(100).WithMessage("Permission code không được vượt quá 100 ký tự")
            .Matches("^[A-Za-z0-9._-]+$").WithMessage("Permission code chứa ký tự không hợp lệ");

        RuleFor(request => request.Dto.PermissionName)
            .NotEmpty().WithMessage("Tên permission không được để trống")
            .MaximumLength(150).WithMessage("Tên permission không được vượt quá 150 ký tự");

        RuleFor(request => request.Dto.Description)
            .MaximumLength(500).WithMessage("Mô tả không được vượt quá 500 ký tự");
    }
}
