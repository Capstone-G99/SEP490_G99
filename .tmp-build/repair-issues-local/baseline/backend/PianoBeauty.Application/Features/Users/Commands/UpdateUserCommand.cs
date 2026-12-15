using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Users.DTOs;

namespace PianoBeauty.Application.Features.Users.Commands;

public sealed record UpdateUserCommand(long Id, UpdateUserDto Dto) : IRequest<Result<UserDto>>;

public sealed class UpdateUserCommandHandler : IRequestHandler<UpdateUserCommand, Result<UserDto>>
{
    private readonly IUserRepository _userRepository;

    public UpdateUserCommandHandler(IUserRepository userRepository)
    {
        _userRepository = userRepository;
    }

    public async Task<Result<UserDto>> Handle(
        UpdateUserCommand request,
        CancellationToken cancellationToken)
    {
        var user = await _userRepository.GetByIdAsync(request.Id, cancellationToken);
        if (user is null)
        {
            return Result<UserDto>.Failure("Không tìm thấy user", 404);
        }

        var username = request.Dto.Username.Trim();
        var email = request.Dto.Email.Trim().ToLowerInvariant();

        if (await _userRepository.ExistsByUsernameAsync(username, request.Id, cancellationToken))
        {
            return Result<UserDto>.Failure("Username đã tồn tại", 409);
        }

        if (await _userRepository.ExistsByEmailAsync(email, request.Id, cancellationToken))
        {
            return Result<UserDto>.Failure("Email đã tồn tại", 409);
        }

        user.Username = username;
        user.Email = email;
        user.FullName = request.Dto.FullName.Trim();
        user.Phone = request.Dto.Phone?.Trim();
        user.IsActive = request.Dto.IsActive;

        await _userRepository.UpdateAsync(user, cancellationToken);
        return Result<UserDto>.Success(UserMappings.ToDto(user));
    }
}

public sealed class UpdateUserCommandValidator : AbstractValidator<UpdateUserCommand>
{
    public UpdateUserCommandValidator()
    {
        RuleFor(request => request.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");

        RuleFor(request => request.Dto.Username)
            .NotEmpty().WithMessage("Username không được để trống")
            .MaximumLength(100).WithMessage("Username không được vượt quá 100 ký tự");

        RuleFor(request => request.Dto.Email)
            .NotEmpty().WithMessage("Email không được để trống")
            .EmailAddress().WithMessage("Email không hợp lệ")
            .MaximumLength(255).WithMessage("Email không được vượt quá 255 ký tự");

        RuleFor(request => request.Dto.FullName)
            .NotEmpty().WithMessage("Họ tên không được để trống")
            .MaximumLength(255).WithMessage("Họ tên không được vượt quá 255 ký tự");

        RuleFor(request => request.Dto.Phone)
            .NotEmpty().WithMessage("Số điện thoại không được để trống")
            .Matches(@"^(?:\+84|84|0)\d{9}$").WithMessage("Số điện thoại không hợp lệ. Vui lòng nhập 0xxxxxxxxx, 84xxxxxxxxx hoặc +84xxxxxxxxx")
            .MaximumLength(30).WithMessage("Số điện thoại không được vượt quá 30 ký tự");
    }
}
