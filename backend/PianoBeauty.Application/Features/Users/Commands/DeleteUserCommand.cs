using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.Users.Commands;

public sealed record DeleteUserCommand(long Id) : IRequest<Result>;

public sealed class DeleteUserCommandHandler : IRequestHandler<DeleteUserCommand, Result>
{
    private readonly IUserRepository _userRepository;

    public DeleteUserCommandHandler(IUserRepository userRepository)
    {
        _userRepository = userRepository;
    }

    public async Task<Result> Handle(
        DeleteUserCommand request,
        CancellationToken cancellationToken)
    {
        var user = await _userRepository.GetByIdAsync(request.Id, cancellationToken);
        if (user is null)
        {
            return Result.Failure("Không tìm thấy user", 404);
        }

        if (!user.IsActive)
        {
            return Result.Success(204);
        }

        user.IsActive = false;
        await _userRepository.UpdateAsync(user, cancellationToken);
        return Result.Success(204);
    }
}

public sealed class DeleteUserCommandValidator : AbstractValidator<DeleteUserCommand>
{
    public DeleteUserCommandValidator()
    {
        RuleFor(request => request.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");
    }
}
