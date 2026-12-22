using System.Net;
using System.Text.Json;
using Microsoft.Extensions.Options;
using PianoBeauty.Infrastructure.Email;

namespace PianoBeauty.API.IntegrationTests;

public sealed class PasswordResetDeliveryTests
{
    [Theory]
    [InlineData(HttpStatusCode.OK)]
    [InlineData(HttpStatusCode.Forbidden)]
    public async Task SendsViaHttpsAndPropagatesRejection(HttpStatusCode status)
    {
        using var http = new HttpClient(new MailHandler(status));
        var service = new SmtpEmailService(Options.Create(new SmtpOptions
        {
            ResendApiKey = "test-key", FromEmail = "sender@example.org",
            FrontendBaseUrl = "https://example.org/"
        }), http);
        var send = service.SendPasswordResetLinkAsync("user@example.org", "Test", "a+b", DateTime.UtcNow.AddMinutes(10));
        if (status == HttpStatusCode.OK) await send;
        else Assert.Equal(status, (await Assert.ThrowsAsync<HttpRequestException>(() => send)).StatusCode);
    }

    private sealed class MailHandler(HttpStatusCode status) : HttpMessageHandler
    {
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Assert.Equal("https://api.resend.com/emails", request.RequestUri!.AbsoluteUri);
            Assert.Equal("Bearer test-key", request.Headers.Authorization!.ToString());
            using var body = JsonDocument.Parse(await request.Content!.ReadAsStringAsync(ct));
            Assert.Equal("user@example.org", body.RootElement.GetProperty("to")[0].GetString());
            Assert.Contains("https://example.org/reset-password?token=a%2Bb", body.RootElement.GetProperty("html").GetString());
            return new HttpResponseMessage(status);
        }
    }
}
