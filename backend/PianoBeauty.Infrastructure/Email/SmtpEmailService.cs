using MailKit.Net.Smtp;
using MailKit.Security;
using System.Net.Http.Json;
using Microsoft.Extensions.Options;
using MimeKit;
using PianoBeauty.Application.Common.Interfaces;

namespace PianoBeauty.Infrastructure.Email;

public sealed class SmtpEmailService : IEmailService
{
    private readonly SmtpOptions _options;
    private readonly HttpClient _http;

    public SmtpEmailService(IOptions<SmtpOptions> options, HttpClient http)
    {
        _options = options.Value;
        _http = http;
    }

    public async Task SendPasswordResetLinkAsync(
        string email,
        string fullName,
        string token,
        DateTime expiresAt,
        CancellationToken cancellationToken = default)
    {
        var link = $"{_options.FrontendBaseUrl.TrimEnd('/')}/reset-password?token={Uri.EscapeDataString(token)}";
        var useResend = !string.IsNullOrWhiteSpace(_options.ResendApiKey);
        if ((!useResend && string.IsNullOrWhiteSpace(_options.Host)) || string.IsNullOrWhiteSpace(_options.FromEmail))
        {
            throw new InvalidOperationException("Missing Smtp:FromEmail or mail transport configuration.");
        }

        var message = new MimeMessage();
        message.From.Add(new MailboxAddress(_options.FromName, _options.FromEmail));
        message.To.Add(MailboxAddress.Parse(email));
        message.Subject = "PianoBeauty - Đặt lại mật khẩu";
        message.Body = new TextPart("html")
        {
            Text = $"<p>Xin chào {System.Net.WebUtility.HtmlEncode(fullName)},</p><p>Nhấn vào liên kết dưới đây để đặt lại mật khẩu. Liên kết chỉ dùng một lần và hết hạn sau 10 phút.</p><p><a href=\"{link}\">Đặt lại mật khẩu</a></p><p>Hết hạn lúc {expiresAt.ToLocalTime():HH:mm dd/MM/yyyy}.</p>"
        };

        if (useResend)
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, "https://api.resend.com/emails");
            request.Headers.Authorization = new("Bearer", _options.ResendApiKey.Trim());
            request.Content = JsonContent.Create(new {
                from = message.From.ToString(), to = new[] { email },
                subject = message.Subject, html = message.HtmlBody
            });
            using var response = await _http.SendAsync(request, cancellationToken);
            response.EnsureSuccessStatusCode();
            return;
        }

        using var client = new SmtpClient();
        var security = _options.Port == 465 ? SecureSocketOptions.SslOnConnect : SecureSocketOptions.StartTls;
        for (var attempt = 1; ; attempt++)
        {
            using var connect = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            connect.CancelAfter(TimeSpan.FromSeconds(10));
            try
            {
                await client.ConnectAsync(_options.Host, _options.Port, security, connect.Token);
                break;
            }
            catch (Exception ex) when (!cancellationToken.IsCancellationRequested &&
                ex is OperationCanceledException or TimeoutException or System.Net.Sockets.SocketException)
            {
                if (attempt == 3)
                    throw new InvalidOperationException($"SMTP connection failed to {_options.Host}:{_options.Port}. Check outbound SMTP access or configure Smtp:ResendApiKey.", ex);
                await Task.Delay(TimeSpan.FromSeconds(attempt), cancellationToken);
            }
        }
        if (!string.IsNullOrWhiteSpace(_options.Username))
        {
            await client.AuthenticateAsync(_options.Username, _options.Password, cancellationToken);
        }

        await client.SendAsync(message, cancellationToken);
        await client.DisconnectAsync(true, cancellationToken);
    }
}
