using System.Threading.Channels;
using PianoBeauty.Application.Common.Interfaces;

namespace PianoBeauty.API.Services;

public sealed class PasswordResetEmailWorker(
    IServiceScopeFactory scopes,
    ILogger<PasswordResetEmailWorker> logger) : BackgroundService, IPasswordResetEmailQueue
{
    private readonly Channel<(long Id, string Email, string Name, string Token, DateTime ExpiresAt)> _queue =
        Channel.CreateUnbounded<(long, string, string, string, DateTime)>();

    public void Enqueue(long requestId, string email, string fullName, string token, DateTime expiresAt)
        => _queue.Writer.TryWrite((requestId, email, fullName, token, expiresAt));

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var job in _queue.Reader.ReadAllAsync(stoppingToken))
        {
            var remaining = job.ExpiresAt - DateTime.UtcNow;
            if (remaining <= TimeSpan.Zero)
            {
                logger.LogWarning("Password reset request {RequestId} expired before delivery", job.Id);
                continue;
            }

            try
            {
                using var timeout = CancellationTokenSource.CreateLinkedTokenSource(stoppingToken);
                timeout.CancelAfter(remaining < TimeSpan.FromMinutes(1) ? remaining : TimeSpan.FromMinutes(1));
                await using var scope = scopes.CreateAsyncScope();
                var mail = scope.ServiceProvider.GetRequiredService<IEmailService>();
                await mail.SendPasswordResetLinkAsync(job.Email, job.Name, job.Token, job.ExpiresAt, timeout.Token);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                return;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Password reset email failed for request {RequestId}", job.Id);
            }
        }
    }
}
