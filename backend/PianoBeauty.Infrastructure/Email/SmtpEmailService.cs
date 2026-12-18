using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using MimeKit;
using PianoBeauty.Application.Common.Interfaces;

namespace PianoBeauty.Infrastructure.Email;

public sealed class SmtpEmailService : IEmailService
{
    private readonly SmtpOptions _options;
    private readonly ILogger<SmtpEmailService> _logger;

    public SmtpEmailService(IOptions<SmtpOptions> options, ILogger<SmtpEmailService> logger)
    {
        _options = options.Value;
        _logger = logger;
    }

    public async Task SendPasswordResetLinkAsync(
        string email,
        string fullName,
        string token,
        DateTime expiresAt,
        CancellationToken cancellationToken = default)
    {
        var link = $"{_options.FrontendBaseUrl.TrimEnd('/')}/reset-password?token={Uri.EscapeDataString(token)}";
        if (string.IsNullOrWhiteSpace(_options.Host) || string.IsNullOrWhiteSpace(_options.FromEmail))
        {
            _logger.LogWarning("SMTP chưa được cấu hình. Link đặt lại mật khẩu cho {Email}: {ResetLink}", email, link);
            return;
        }

        var message = new MimeMessage();
        message.From.Add(new MailboxAddress(_options.FromName, _options.FromEmail));
        message.To.Add(MailboxAddress.Parse(email));
        message.Subject = "PianoBeauty - Đặt lại mật khẩu";
        message.Body = new TextPart("html")
        {
            Text = $"<p>Xin chào {System.Net.WebUtility.HtmlEncode(fullName)},</p><p>Nhấn vào liên kết dưới đây để đặt lại mật khẩu. Liên kết chỉ dùng một lần và hết hạn sau 10 phút.</p><p><a href=\"{link}\">Đặt lại mật khẩu</a></p><p>Hết hạn lúc {expiresAt.ToLocalTime():HH:mm dd/MM/yyyy}.</p>"
        };

        using var client = new SmtpClient();
        await client.ConnectAsync(_options.Host, _options.Port, SecureSocketOptions.StartTlsWhenAvailable, cancellationToken);
        if (!string.IsNullOrWhiteSpace(_options.Username))
        {
            await client.AuthenticateAsync(_options.Username, _options.Password, cancellationToken);
        }

        await client.SendAsync(message, cancellationToken);
        await client.DisconnectAsync(true, cancellationToken);
    }
}
