using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Users.DTOs;

namespace PianoBeauty.Application.Features.Users.Commands;

public sealed record UnlockUserCommand(long Id) : IRequest<Result<UserDto>>;

public sealed class UnlockUserCommandHandler : IRequestHandler<UnlockUserCommand, Result<UserDto>>
{
    private readonly IUserRepository _userRepository;

    public UnlockUserCommandHandler(IUserRepository userRepository)
    {
        _userRepository = userRepository;
    }

    public async Task<Result<UserDto>> Handle(UnlockUserCommand request, CancellationToken cancellationToken)
    {
        var user = await _userRepository.GetByIdAsync(request.Id, cancellationToken);
        if (user is null)
        {
            return Result<UserDto>.Failure("Không tìm thấy user", 404);
        }

        user.FailedLoginAttempts = 0;
        user.LockedUntil = null;
        await _userRepository.UpdateAsync(user, cancellationToken);

        return Result<UserDto>.Success(UserMappings.ToDto(user));
    }
}
