namespace PianoBeauty.Application.Common.Interfaces;

public interface IEmailService
{
    Task SendPasswordResetLinkAsync(
        string email,
        string fullName,
        string token,
        DateTime expiresAt,
        CancellationToken cancellationToken = default);
}
