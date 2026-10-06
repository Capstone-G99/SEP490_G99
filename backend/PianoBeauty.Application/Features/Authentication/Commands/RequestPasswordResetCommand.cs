using System.Threading;
using System.Threading.Tasks;
using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.Authentication.Commands;

public class RequestPasswordResetCommand : IRequest<Result<bool>>
{
    public string Email { get; }

    public RequestPasswordResetCommand(string email)
    {
        Email = email;
    }
}

public class RequestPasswordResetCommandHandler : IRequestHandler<RequestPasswordResetCommand, Result<bool>>
{
    private readonly IUserRepository _userRepository;

    public RequestPasswordResetCommandHandler(IUserRepository userRepository)
    {
        _userRepository = userRepository;
    }

    public async Task<Result<bool>> Handle(RequestPasswordResetCommand request, CancellationToken cancellationToken)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        var user = await _userRepository.GetByEmailAsync(email, cancellationToken);

        if (user == null)
        {
            // For security, don't reveal if user exists or not, just return success
            return Result<bool>.Success(true);
        }

        user.ResetPasswordRequested = true;
        user.UpdatedAt = System.DateTime.UtcNow;

        await _userRepository.UpdateAsync(user, cancellationToken);
        
        return Result<bool>.Success(true);
    }
}

public class RequestPasswordResetCommandValidator : AbstractValidator<RequestPasswordResetCommand>
{
    public RequestPasswordResetCommandValidator()
    {
        RuleFor(x => x.Email)
            .NotEmpty().WithMessage("Email không được để trống")
            .EmailAddress().WithMessage("Email không hợp lệ");
    }
}

