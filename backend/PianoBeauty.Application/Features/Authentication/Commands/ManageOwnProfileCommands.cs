using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Users.DTOs;

namespace PianoBeauty.Application.Features.Authentication.Commands;

public sealed class UpdateOwnProfileDto
{
    public string Username { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string? Phone { get; set; }
}

public sealed record UpdateOwnProfileCommand(UpdateOwnProfileDto Dto)
    : IRequest<Result<UserDto>>;

public sealed class UpdateOwnProfileCommandHandler
    : IRequestHandler<UpdateOwnProfileCommand, Result<UserDto>>
{
    private readonly IUserRepository _users;
    private readonly ICurrentUserService _currentUser;

    public UpdateOwnProfileCommandHandler(
        IUserRepository users,
        ICurrentUserService currentUser)
    {
        _users = users;
        _currentUser = currentUser;
    }

    public async Task<Result<UserDto>> Handle(
        UpdateOwnProfileCommand request,
        CancellationToken cancellationToken)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.UserId is null)
        {
            return Result<UserDto>.Failure("Chưa đăng nhập", 401);
        }

        var user = await _users.GetByIdAsync(_currentUser.UserId.Value, cancellationToken);
        if (user is null)
        {
            return Result<UserDto>.Failure("Không tìm thấy người dùng", 404);
        }

        var username = request.Dto.Username.Trim();
        var email = request.Dto.Email.Trim().ToLowerInvariant();

        if (await _users.ExistsByUsernameAsync(username, user.UserId, cancellationToken))
        {
            return Result<UserDto>.Failure("Tên đăng nhập đã tồn tại", 409);
        }

        if (await _users.ExistsByEmailAsync(email, user.UserId, cancellationToken))
        {
            return Result<UserDto>.Failure("Email đã tồn tại", 409);
        }

        user.Username = username;
        user.Email = email;
        user.FullName = request.Dto.FullName.Trim();
        user.Phone = string.IsNullOrWhiteSpace(request.Dto.Phone) ? null : request.Dto.Phone.Trim();
        user.UpdatedAt = DateTime.UtcNow;

        await _users.UpdateAsync(user, cancellationToken);
        return Result<UserDto>.Success(UserMappings.ToDto(user));
    }
}

public sealed class UpdateOwnProfileCommandValidator : AbstractValidator<UpdateOwnProfileCommand>
{
    public UpdateOwnProfileCommandValidator()
    {
        RuleFor(x => x.Dto.Username).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Dto.Email).NotEmpty().EmailAddress().MaximumLength(255);
        RuleFor(x => x.Dto.FullName).NotEmpty().MaximumLength(255);
        RuleFor(x => x.Dto.Phone).MaximumLength(30);
    }
}

public sealed class ChangeOwnPasswordDto
{
    public string CurrentPassword { get; set; } = string.Empty;
    public string NewPassword { get; set; } = string.Empty;
}

public sealed record ChangeOwnPasswordCommand(ChangeOwnPasswordDto Dto)
    : IRequest<Result<bool>>;

public sealed class ChangeOwnPasswordCommandHandler
    : IRequestHandler<ChangeOwnPasswordCommand, Result<bool>>
{
    private readonly IUserRepository _users;
    private readonly ICurrentUserService _currentUser;
    private readonly IPasswordHasher _passwordHasher;

    public ChangeOwnPasswordCommandHandler(
        IUserRepository users,
        ICurrentUserService currentUser,
        IPasswordHasher passwordHasher)
    {
        _users = users;
        _currentUser = currentUser;
        _passwordHasher = passwordHasher;
    }

    public async Task<Result<bool>> Handle(
        ChangeOwnPasswordCommand request,
        CancellationToken cancellationToken)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.UserId is null)
        {
            return Result<bool>.Failure("Chưa đăng nhập", 401);
        }

        var user = await _users.GetByIdAsync(_currentUser.UserId.Value, cancellationToken);
        if (user is null)
        {
            return Result<bool>.Failure("Không tìm thấy người dùng", 404);
        }

        if (!_passwordHasher.Verify(request.Dto.CurrentPassword, user.PasswordHash))
        {
            return Result<bool>.Failure("Mật khẩu hiện tại không chính xác", 400);
        }

        if (_passwordHasher.Verify(request.Dto.NewPassword, user.PasswordHash))
        {
            return Result<bool>.Failure("Mật khẩu mới phải khác mật khẩu hiện tại", 400);
        }

        user.PasswordHash = _passwordHasher.Hash(request.Dto.NewPassword);
        user.UpdatedAt = DateTime.UtcNow;
        await _users.UpdateAsync(user, cancellationToken);

        return Result<bool>.Success(true);
    }
}

public sealed class ChangeOwnPasswordCommandValidator : AbstractValidator<ChangeOwnPasswordCommand>
{
    public ChangeOwnPasswordCommandValidator()
    {
        RuleFor(x => x.Dto.CurrentPassword).NotEmpty();
        RuleFor(x => x.Dto.NewPassword)
            .NotEmpty()
            .MinimumLength(8)
            .Matches("[A-Z]").WithMessage("Mật khẩu mới phải có ít nhất một chữ hoa")
            .Matches("[a-z]").WithMessage("Mật khẩu mới phải có ít nhất một chữ thường")
            .Matches("[0-9]").WithMessage("Mật khẩu mới phải có ít nhất một chữ số");
    }
}
