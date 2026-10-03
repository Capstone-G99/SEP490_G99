using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Permissions.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Permissions.Commands;

public sealed record CreatePermissionCommand(CreatePermissionDto Dto) : IRequest<Result<PermissionDto>>;

public sealed class CreatePermissionCommandHandler
    : IRequestHandler<CreatePermissionCommand, Result<PermissionDto>>
{
    private readonly IPermissionRepository _permissionRepository;

    public CreatePermissionCommandHandler(IPermissionRepository permissionRepository)
    {
        _permissionRepository = permissionRepository;
    }

    public async Task<Result<PermissionDto>> Handle(
        CreatePermissionCommand request,
        CancellationToken cancellationToken)
    {
        var code = request.Dto.PermissionCode.Trim().ToLowerInvariant();
        var name = request.Dto.PermissionName.Trim();

        if (await _permissionRepository.ExistsByCodeAsync(code, cancellationToken: cancellationToken))
        {
            return Result<PermissionDto>.Failure("Permission code đã tồn tại", 409);
        }

        if (await _permissionRepository.ExistsByNameAsync(name, cancellationToken: cancellationToken))
        {
            return Result<PermissionDto>.Failure("Tên permission đã tồn tại", 409);
        }

        var permission = await _permissionRepository.AddAsync(new Permission
        {
            PermissionCode = code,
            PermissionName = name,
            Description = request.Dto.Description?.Trim()
        }, cancellationToken);

        return Result<PermissionDto>.Success(PermissionMappings.ToDto(permission), 201);
    }
}

public sealed class CreatePermissionCommandValidator : AbstractValidator<CreatePermissionCommand>
{
    public CreatePermissionCommandValidator()
    {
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
