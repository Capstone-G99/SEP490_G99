using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.Authentication.Commands;

public class AdminResetPasswordCommand : IRequest<Result<string>>
{
    public long UserId { get; }

    public AdminResetPasswordCommand(long userId)
    {
        UserId = userId;
    }
}

public class AdminResetPasswordCommandHandler : IRequestHandler<AdminResetPasswordCommand, Result<string>>
{
    private readonly IUserRepository _userRepository;
    private readonly IPasswordHasher _passwordHasher;

    public AdminResetPasswordCommandHandler(IUserRepository userRepository, IPasswordHasher passwordHasher)
    {
        _userRepository = userRepository;
        _passwordHasher = passwordHasher;
    }

    public async Task<Result<string>> Handle(AdminResetPasswordCommand request, CancellationToken cancellationToken)
    {
        var user = await _userRepository.GetByIdAsync(request.UserId, cancellationToken);
        if (user == null)
        {
            return Result<string>.Failure("Không tìm thấy người dùng", 404);
        }

        // Generate strong password
        var newPassword = GenerateStrongPassword();
        
        user.PasswordHash = _passwordHasher.Hash(newPassword);
        user.ResetPasswordRequested = false;
        user.UpdatedAt = DateTime.UtcNow;

        await _userRepository.UpdateAsync(user, cancellationToken);

        // TODO: Send Email here using IEmailService if available
        // For now, we return it to the frontend so it can be displayed/logged
        
        return Result<string>.Success(newPassword);
    }

    private string GenerateStrongPassword()
    {
        const string upper = "ABCDEFGHJKLMNOPQRSTUVWXYZ";
        const string lower = "abcdefghijklmnopqrstuvwxyz";
        const string digits = "0123456789";
        const string specials = "!@#$?_-";

        var random = new Random();
        var chars = new[]
        {
            upper[random.Next(upper.Length)],
            lower[random.Next(lower.Length)],
            digits[random.Next(digits.Length)],
            specials[random.Next(specials.Length)]
        }.ToList();

        const string allChars = upper + lower + digits + specials;
        for (int i = 0; i < 8; i++)
        {
            chars.Add(allChars[random.Next(allChars.Length)]);
        }

        return new string(chars.OrderBy(x => random.Next()).ToArray());
    }
}
