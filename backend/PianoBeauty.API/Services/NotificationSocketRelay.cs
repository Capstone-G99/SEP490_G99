using System.Diagnostics;
using System.Net.Http;
using System.Security.Cryptography;
using PianoBeauty.Infrastructure.Identity;
using Microsoft.Extensions.Options;

namespace PianoBeauty.API.Services;

// Bridges successful API changes to the official Socket.IO Node server.
// The bounded feed coalesces bursts so slow clients cannot hold up API requests.
public sealed class NotificationSocketRelay(
    NotificationChangeFeed feed,
        IConfiguration configuration,
        IHostEnvironment environment,
    IOptions<JwtOptions> jwtOptions,
        ILogger<NotificationSocketRelay> logger,
        IHttpClientFactory httpClients) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!configuration.GetValue("Realtime:Enabled", true))
        {
            return;
        }

        var autoStart = configuration.GetValue("Realtime:AutoStart", environment.IsDevelopment());
        var publishKey = configuration["Realtime:PublishKey"];
        if (string.IsNullOrWhiteSpace(publishKey) && autoStart)
        {
            publishKey = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
        }

        if (string.IsNullOrWhiteSpace(publishKey) || publishKey.Length < 32)
        {
            logger.LogError("Configure Realtime:PublishKey (32+ characters) for the Socket.IO relay.");
            return;
        }
        var configuredServerUrl = configuration["Realtime:ServerUrl"]?.Trim();
        if (string.IsNullOrWhiteSpace(configuredServerUrl))
        {
            configuredServerUrl = "http://127.0.0.1:5001";
        }

        if (!Uri.TryCreate(configuredServerUrl, UriKind.Absolute, out var serverUrl)
                    && !configuredServerUrl.Contains("://", StringComparison.Ordinal))
        {
            Uri.TryCreate($"https://{configuredServerUrl}", UriKind.Absolute, out serverUrl);
        }

        if (serverUrl == null || serverUrl.Scheme is not ("http" or "https")
                    || string.IsNullOrWhiteSpace(serverUrl.Host))
        {
            logger.LogError(
                "Realtime:ServerUrl is invalid. Configure an absolute HTTP(S) URL or hostname; realtime relay is disabled.");
            return;
        }
        using var client = httpClients.CreateClient(nameof(NotificationSocketRelay));
        client.BaseAddress = serverUrl;
        client.Timeout = TimeSpan.FromSeconds(3);
        client.DefaultRequestHeaders.Add("X-Publish-Key", publishKey);
        var subscription = feed.Subscribe();
        try
        {
            while (!stoppingToken.IsCancellationRequested)
            {
                Process? child = null;
                using var attempt = CancellationTokenSource.CreateLinkedTokenSource(stoppingToken);
                try
                {
                    if (autoStart)
                    {
                        child = StartServer(serverUrl, publishKey);
                    }

                    if (child != null)
                    {
                        child.EnableRaisingEvents = true;
                        child.Exited += (_, _) => { try { attempt.Cancel(); } catch (ObjectDisposedException) { } };
                        if (child.HasExited)
                        {
                            attempt.Cancel();
                        }
                    }
                    // Retry a pending signal until the gateway comes back. On
                    // reconnect, clients also reload to catch up missed events.
                    while (await subscription.Reader.WaitToReadAsync(attempt.Token))
                    {
                        while (subscription.Reader.TryRead(out _))
                        {
                        }
                        while (!attempt.IsCancellationRequested)
                        {
                            try
                            {
                                using var response = await client.PostAsync("/internal/notifications/changed", null, attempt.Token);
                                response.EnsureSuccessStatusCode();
                                break;
                            }
                            catch (Exception exception) when (!attempt.IsCancellationRequested
                                && exception is HttpRequestException or TaskCanceledException)
                            {
                                logger.LogWarning("Socket.IO relay unavailable; retrying notification delivery.");
                                await Task.Delay(TimeSpan.FromSeconds(3), attempt.Token);
                            }
                        }
                    }
                }
                catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { break; }
                catch (Exception exception)
                {
                    logger.LogWarning("Socket.IO server stopped or could not start ({ErrorType}). Check Node.js and run npm ci in PianoBeauty.Realtime.", exception.GetType().Name);
                }
                finally
                {
                    if (child != null)
                    {
                        // Only stop the process created by this API instance.
                        try
                        {
                            if (!child.HasExited)
                            {
                                child.Kill(entireProcessTree: true);
                            }
                        }
                        catch (InvalidOperationException) { }
                        child.Dispose();
                    }
                }
                await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { }
        finally { feed.Unsubscribe(subscription.Id); }
    }

    private Process StartServer(Uri serverUrl, string publishKey)
    {
        if (!serverUrl.IsLoopback || serverUrl.Scheme != "http")
        {
            throw new InvalidOperationException("AutoStart requires a loopback HTTP Realtime:ServerUrl.");
        }

        var directory = configuration["Realtime:ServerDirectory"]
                    ?? Path.GetFullPath(Path.Combine(environment.ContentRootPath, "..", "PianoBeauty.Realtime"));
        if (!File.Exists(Path.Combine(directory, "node_modules", "socket.io", "package.json")))
        {
            throw new InvalidOperationException("Install Socket.IO server dependencies with npm ci in PianoBeauty.Realtime.");
        }

        var start = new ProcessStartInfo(configuration["Realtime:NodeExecutable"] ?? "node")
        {
            WorkingDirectory = directory,
            UseShellExecute = false,
            CreateNoWindow = true
        };
        start.ArgumentList.Add(Path.Combine(directory, "server.js"));
        start.Environment["JWT_SECRET"] = jwtOptions.Value.Secret;
        start.Environment["JWT_ISSUER"] = jwtOptions.Value.Issuer;
        start.Environment["JWT_AUDIENCE"] = jwtOptions.Value.Audience;
        start.Environment["SOCKET_IO_PUBLISH_KEY"] = publishKey;
        start.Environment["SOCKET_IO_PORT"] = serverUrl.Port.ToString();
        start.Environment["SOCKET_IO_HOST"] = serverUrl.Host;
        start.Environment["SOCKET_IO_ALLOWED_ORIGINS"] = configuration["Realtime:AllowedOrigins"]
            ?? "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174,http://localhost:3000";
        return Process.Start(start) ?? throw new InvalidOperationException("Could not start Socket.IO server.");
    }
}
