using PianoBeauty.API.Services;

namespace PianoBeauty.API.IntegrationTests;

public sealed class NotificationChangeFeedTests
{
    [Fact]
    public async Task ChangesReachEverySubscribedRelay()
    {
        var feed = new NotificationChangeFeed();
        var owner = feed.Subscribe();
        var staff = feed.Subscribe();
        feed.Publish();
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(2));
        (await owner.Reader.ReadAsync(timeout.Token)).Should().BeTrue();
        (await staff.Reader.ReadAsync(timeout.Token)).Should().BeTrue();
        feed.Unsubscribe(owner.Id);
        feed.Unsubscribe(staff.Id);
    }

    [Fact]
    public async Task SlowBrowserCoalescesBurstsAndDisconnectReleasesItsSubscription()
    {
        var feed = new NotificationChangeFeed();
        var connection = feed.Subscribe();
        for (var i = 0; i < 1000; i++)
            feed.Publish();
        connection.Reader.TryRead(out _).Should().BeTrue();
        connection.Reader.TryRead(out _).Should().BeFalse();
        feed.Unsubscribe(connection.Id);
        feed.Publish();
        (await connection.Reader.WaitToReadAsync()).Should().BeFalse();
    }
}
