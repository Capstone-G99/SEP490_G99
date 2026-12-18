using System.Collections.Concurrent;
using System.Threading.Channels;

namespace PianoBeauty.API.Services;

// Internal queue for the Socket.IO relay. Browsers receive notifications over
// Socket.IO and reload their data through the existing authorized APIs.
public sealed class NotificationChangeFeed
{
    private readonly ConcurrentDictionary<Guid, Channel<bool>> subscribers = new();

    public (Guid Id, ChannelReader<bool> Reader) Subscribe()
    {
        var id = Guid.NewGuid();
        var channel = Channel.CreateBounded<bool>(new BoundedChannelOptions(1)
        {
            FullMode = BoundedChannelFullMode.DropOldest,
            SingleReader = true
        });
        subscribers[id] = channel;
        return (id, channel.Reader);
    }

    public void Unsubscribe(Guid id)
    {
        if (subscribers.TryRemove(id, out var channel))
        {
            channel.Writer.TryComplete();
        }
    }

    public void Publish()
    {
        foreach (var channel in subscribers.Values)
        {
            channel.Writer.TryWrite(true);
        }
    }
}
