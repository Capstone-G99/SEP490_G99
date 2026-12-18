using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Authentication.DTOs;

namespace PianoBeauty.Application.Features.Authentication.Commands;

public sealed record LoginCommand(LoginRequestDto Dto) : IRequest<Result<LoginResponseDto>>;

public sealed class LoginCommandHandler : IRequestHandler<LoginCommand, Result<LoginResponseDto>>
{
    private const int MaximumFailedAttempts = 5;
    private static readonly TimeSpan LockoutDuration = TimeSpan.FromMinutes(30);

    private readonly IUserRepository _userRepository;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IJwtTokenService _jwtTokenService;

    public LoginCommandHandler(
        IUserRepository userRepository,
        IPasswordHasher passwordHasher,
        IJwtTokenService jwtTokenService)
    {
        _userRepository = userRepository;
        _passwordHasher = passwordHasher;
        _jwtTokenService = jwtTokenService;
    }

    public async Task<Result<LoginResponseDto>> Handle(
        LoginCommand request,
        CancellationToken cancellationToken)
    {
        var email = request.Dto.Email.Trim().ToLowerInvariant();
        var user = await _userRepository.GetByEmailAsync(email, cancellationToken);

        if (user is null)
        {
            return Result<LoginResponseDto>.Failure(
                "Email hoặc mật khẩu không chính xác", 401);
        }

        if (!user.IsActive)
        {
            return Result<LoginResponseDto>.Failure(
                "Tài khoản đã bị vô hiệu hóa", 403);
        }

        var now = DateTime.UtcNow;
        if (user.LockedUntil.HasValue && user.LockedUntil.Value > now)
        {
            return Result<LoginResponseDto>.Failure(
                "Tài khoản đang tạm khóa do nhập sai mật khẩu 5 lần. Vui lòng thử lại sau 30 phút hoặc liên hệ quản trị viên để được mở khóa.", 429);
        }

        if (user.LockedUntil.HasValue && user.LockedUntil.Value <= now)
        {
            user.LockedUntil = null;
            user.FailedLoginAttempts = 0;
        }

        if (!_passwordHasher.Verify(request.Dto.Password, user.PasswordHash))
        {
            user.FailedLoginAttempts++;

            if (user.FailedLoginAttempts >= MaximumFailedAttempts)
            {
                user.LockedUntil = now.Add(LockoutDuration);
                await _userRepository.UpdateAsync(user, cancellationToken);

                return Result<LoginResponseDto>.Failure(
                    "Bạn đã nhập sai mật khẩu 5 lần. Tài khoản tạm khóa trong 30 phút; sau thời gian này bạn có thể đăng nhập lại hoặc liên hệ quản trị viên để được mở khóa sớm.", 429);
            }

            await _userRepository.UpdateAsync(user, cancellationToken);

            return Result<LoginResponseDto>.Failure(
                "Email hoặc mật khẩu không chính xác", 401);
        }

        if (user.Role == null || !Domain.RoleCodes.IsSupported(user.Role.RoleCode))
        {
            return Result<LoginResponseDto>.Failure("Vai trò của tài khoản không còn được hỗ trợ", 403);
        }

        user.FailedLoginAttempts = 0;
        user.LockedUntil = null;
        await _userRepository.UpdateAsync(user, cancellationToken);

        var token = _jwtTokenService.GenerateToken(user);

        return Result<LoginResponseDto>.Success(new LoginResponseDto
        {
            AccessToken = token.AccessToken,
            ExpiresIn = token.ExpiresIn,
            TokenType = token.TokenType,
            User = new AuthenticatedUserDto
            {
                Id = user.UserId,
                Username = user.Username,
                Email = user.Email,
                FullName = user.FullName,
                Role = user.Role.RoleCode,
                Permissions = user.Role.RolePermissions
                    .Select(item => item.Permission.PermissionCode)
                    .OrderBy(code => code)
                    .ToList()
            }
        });
    }
}

public sealed class LoginCommandValidator : AbstractValidator<LoginCommand>
{
    public LoginCommandValidator()
    {
        RuleFor(x => x.Dto.Email)
            .NotEmpty().WithMessage("Email không được để trống")
            .EmailAddress().WithMessage("Email không hợp lệ");

        RuleFor(x => x.Dto.Password)
            .NotEmpty().WithMessage("Mật khẩu không được để trống");
    }
}
