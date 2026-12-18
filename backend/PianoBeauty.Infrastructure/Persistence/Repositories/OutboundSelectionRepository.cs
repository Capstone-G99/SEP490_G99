using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain;
using PianoBeauty.Application.Common.Interfaces;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class OutboundSelectionRepository(PianoBeautyDbContext db) : IOutboundSelectionRepository
{
    private sealed record Hold(long UserId, Guid Session, DateTime ExpiresAt);
    private static readonly SemaphoreSlim Gate = new(1);
    private static readonly Dictionary<long, Hold> Holds = [];
    private static readonly TimeSpan Duration = TimeSpan.FromMinutes(1);

    private static void RemoveExpired(DateTime now)
    {
        foreach (var id in Holds
            .Where(pair => pair.Value.ExpiresAt <= now)
            .Select(pair => pair.Key)
            .ToArray())
        {
            Holds.Remove(id);
        }
    }

    public async Task<long[]> RefreshAsync(long userId, Guid session, CancellationToken ct)
    {
        await Gate.WaitAsync(ct);
        try
        {
            var now = DateTime.UtcNow;
            RemoveExpired(now);
            var owned = Holds
                .Where(pair => pair.Value.UserId == userId && pair.Value.Session == session)
                .Select(pair => pair.Key)
                .ToArray();
            foreach (var id in owned)
            {
                Holds[id] = new(userId, session, now + Duration);
            }

            return Holds.Keys.Except(owned).ToArray();
        }
        finally { Gate.Release(); }
    }

    public async Task<(bool Success, string? Error)> HoldAsync(
        long userId,
        Guid session,
        long instrumentId,
        CancellationToken ct)
    {
        await Gate.WaitAsync(ct);
        try
        {
            var now = DateTime.UtcNow;
            RemoveExpired(now);
            if (Holds.TryGetValue(instrumentId, out var hold) && (hold.UserId != userId || hold.Session != session))
            {
                return (false, "Đàn đang được chọn trong một đơn xuất hàng khác.");
            }

            var instrument = await db.Instruments
                .AsNoTracking()
                .SingleOrDefaultAsync(item => item.InstrumentId == instrumentId, ct);
            if (instrument is null || !InventoryLifecycle.CanIssue(instrument))
            {
                return (false, "Đàn không còn khả dụng để xuất kho.");
            }

            Holds[instrumentId] = new(userId, session, now + Duration);
            return (true, null);
        }
        finally { Gate.Release(); }
    }

    public async Task ReleaseAsync(
        long userId,
        Guid session,
        long? instrumentId,
        CancellationToken ct)
    {
        await Gate.WaitAsync(ct);
        try
        {
            foreach (var id in Holds
                .Where(pair => pair.Value.UserId == userId && pair.Value.Session == session
                && (!instrumentId.HasValue || pair.Key == instrumentId))
                    .Select(pair => pair.Key)
                    .ToArray())
            {
                Holds.Remove(id);
            }
        }
        finally { Gate.Release(); }
    }

    public async Task<bool> ValidateAsync(
        Guid? session,
        long? userId,
        IEnumerable<long> instrumentIds,
        CancellationToken ct)
    {
        await Gate.WaitAsync(ct);
        try
        {
            RemoveExpired(DateTime.UtcNow);
            return instrumentIds.Distinct().All(id =>
            {
                var held = Holds.TryGetValue(id, out var hold);
                return !((held && (hold!.Session != session || hold.UserId != userId)) || (!held && session.HasValue));
            });
        }
        finally { Gate.Release(); }
    }

    public async Task ConsumeAsync(
        Guid? session,
        long? userId,
        IEnumerable<long> instrumentIds,
        CancellationToken ct)
    {
        if (!session.HasValue || !userId.HasValue)
        {
            return;
        }

        await Gate.WaitAsync(ct);
        try
        {
            foreach (var id in instrumentIds
                .Distinct()
                .Where(id => Holds.TryGetValue(id, out var hold)
                && hold.Session == session && hold.UserId == userId)
                    .ToArray())
            {
                Holds.Remove(id);
            }
        }
        finally { Gate.Release(); }
    }
}
