using System.Net;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Microsoft.Extensions.FileProviders;
using PianoBeauty.API.Services;
using PianoBeauty.Infrastructure.Identity;

namespace PianoBeauty.API.IntegrationTests;

public sealed class NotificationSocketRelayTests
{
    [Fact]
    public async Task ApiChangeIsSentToSocketIoWithPrivatePublishCredential()
    {
        var received = new TaskCompletionSource<(string Url, string Key)>(TaskCreationOptions.RunContinuationsAsynchronously);
        var handler = new CallbackHandler(request =>
        {
            received.TrySetResult((request.RequestUri!.ToString(), request.Headers.GetValues("X-Publish-Key").Single()));
            return new HttpResponseMessage(HttpStatusCode.NoContent);
        });
        var feed = new NotificationChangeFeed();
        using var relay = CreateRelay(feed, handler);
        await relay.StartAsync(default);
        feed.Publish();
        var delivery = await received.Task.WaitAsync(TimeSpan.FromSeconds(2));
        delivery.Url.Should().Be("http://127.0.0.1:5001/internal/notifications/changed");
        delivery.Key.Should().Be("test-publish-key-at-least-32-characters");
        await relay.StopAsync(default);
    }

    [Fact]
    public async Task TemporaryGatewayFailureRetriesPendingSignal()
    {
        var delivered = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var attempts = 0;
        var handler = new CallbackHandler(_ =>
        {
            if (Interlocked.Increment(ref attempts) == 1)
                throw new HttpRequestException("Gateway restarting");
            delivered.TrySetResult();
            return new HttpResponseMessage(HttpStatusCode.NoContent);
        });
        var feed = new NotificationChangeFeed();
        using var relay = CreateRelay(feed, handler);
        await relay.StartAsync(default);
        feed.Publish();
        await delivered.Task.WaitAsync(TimeSpan.FromSeconds(5));
        attempts.Should().Be(2);
        await relay.StopAsync(default);
    }

    private static NotificationSocketRelay CreateRelay(NotificationChangeFeed feed, HttpMessageHandler handler)
    {
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Realtime:AutoStart"] = "false",
            ["Realtime:PublishKey"] = "test-publish-key-at-least-32-characters"
        }).Build();
        return new NotificationSocketRelay(
            feed,
            configuration,
            new TestHostEnvironment(),
            Options.Create(new JwtOptions()),
                NullLogger<NotificationSocketRelay>.Instance,
                new ClientFactory(handler));
    }

    private sealed class ClientFactory(HttpMessageHandler handler) : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => new(handler, disposeHandler: false);
    }

    private sealed class CallbackHandler(Func<HttpRequestMessage, HttpResponseMessage> callback) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
            => Task.FromResult(callback(request));
    }

    private sealed class TestHostEnvironment : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = "Testing";
        public string ApplicationName { get; set; } = "PianoBeauty.API";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }
}
