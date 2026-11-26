using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Roles.DTOs;
using PianoBeauty.Application.Features.Users.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Users.Commands;

public sealed record CreateUserCommand(CreateUserDto Dto) : IRequest<Result<UserDto>>;

public sealed class CreateUserCommandHandler : IRequestHandler<CreateUserCommand, Result<UserDto>>
{
    private readonly IUserRepository _userRepository;
    private readonly IRoleRepository _roleRepository;
    private readonly IPasswordHasher _passwordHasher;

    public CreateUserCommandHandler(
        IUserRepository userRepository,
        IRoleRepository roleRepository,
        IPasswordHasher passwordHasher)
    {
        _userRepository = userRepository;
        _roleRepository = roleRepository;
        _passwordHasher = passwordHasher;
    }

    public async Task<Result<UserDto>> Handle(
        CreateUserCommand request,
        CancellationToken cancellationToken)
    {
        var username = request.Dto.Username.Trim();
        var email = request.Dto.Email.Trim().ToLowerInvariant();

        if (await _userRepository.ExistsByUsernameAsync(username, cancellationToken: cancellationToken))
        {
            return Result<UserDto>.Failure("Username đã tồn tại", 409);
        }

        if (await _userRepository.ExistsByEmailAsync(email, cancellationToken: cancellationToken))
        {
            return Result<UserDto>.Failure("Email đã tồn tại", 409);
        }

        var role = await _roleRepository.GetByIdAsync(request.Dto.RoleId, cancellationToken);
        if (role is null)
        {
            return Result<UserDto>.Failure("Không tìm thấy role", 404);
        }

        var user = new User
        {
            Username = username,
            Email = email,
            PasswordHash = _passwordHasher.Hash(request.Dto.Password),
            FullName = request.Dto.FullName.Trim(),
            Phone = request.Dto.Phone?.Trim(),
            RoleId = role.RoleId,
            Role = role,
            IsActive = true,
            FailedLoginAttempts = 0
        };

        var created = await _userRepository.AddAsync(user, cancellationToken);
        return Result<UserDto>.Success(UserMappings.ToDto(created), 201);
    }
}

public sealed class CreateUserCommandValidator : AbstractValidator<CreateUserCommand>
{
    public CreateUserCommandValidator()
    {
        RuleFor(request => request.Dto.Username)
            .NotEmpty().WithMessage("Username không được để trống")
            .MaximumLength(100).WithMessage("Username không được vượt quá 100 ký tự");

        RuleFor(request => request.Dto.Email)
            .NotEmpty().WithMessage("Email không được để trống")
            .EmailAddress().WithMessage("Email không hợp lệ")
            .MaximumLength(255).WithMessage("Email không được vượt quá 255 ký tự");

        RuleFor(request => request.Dto.Password)
            .NotEmpty().WithMessage("Mật khẩu không được để trống")
            .MinimumLength(8).WithMessage("Mật khẩu phải có ít nhất 8 ký tự")
            .MaximumLength(100).WithMessage("Mật khẩu không được vượt quá 100 ký tự");

        RuleFor(request => request.Dto.FullName)
            .NotEmpty().WithMessage("Họ tên không được để trống")
            .MaximumLength(255).WithMessage("Họ tên không được vượt quá 255 ký tự");

        RuleFor(request => request.Dto.Phone)
            .NotEmpty().WithMessage("Số điện thoại không được để trống")
            .Matches(@"^(?:\+84|84|0)\d{9}$").WithMessage("Số điện thoại không hợp lệ. Vui lòng nhập 0xxxxxxxxx, 84xxxxxxxxx hoặc +84xxxxxxxxx")
            .MaximumLength(30).WithMessage("Số điện thoại không được vượt quá 30 ký tự");

        RuleFor(request => request.Dto.RoleId)
            .GreaterThan(0).WithMessage("Role không hợp lệ");
    }
}
