using Microsoft.EntityFrameworkCore;
using System.Text.Json.Nodes;
using PianoBeauty.Domain;
using PianoBeauty.Application.Common.Interfaces;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class OutboundSelectionRepository(PianoBeautyDbContext db) : IOutboundSelectionRepository
{
    private sealed record Hold(long UserId, Guid Session, DateTime ExpiresAt);
    private static readonly SemaphoreSlim Gate = new(1);
    private static readonly Dictionary<long, Hold> Holds = [];
    private static readonly TimeSpan Duration = TimeSpan.FromMinutes(1);

    public async Task<string?> GetAuditConflictAsync(IReadOnlyCollection<long> instrumentIds, CancellationToken ct)
    {
        var missing = await InstrumentRepository.UnconfirmedLocations(db)
            .Where(entry => instrumentIds.Contains(entry.InstrumentId))
            .Select(entry => new
            {
                entry.Instrument.InventoryNumber,
                entry.Instrument.SerialNumber,
                entry.Instrument.Model.ModelName,
                entry.Instrument.Model.Brand.BrandName,
                entry.PerformedByUser.FullName,
                entry.PerformedByUser.Username,
                entry.TransactionDate,
                entry.Notes
            })
            .ToListAsync(ct);
        if (missing.Count == 0)
        {
            return null;
        }

        // Audit transactions store the alphanumeric report code in Notes, not the numeric ReferenceId.
        var reportIds = missing.Select(item => ReportId(item.Notes)).OfType<string>().Distinct().ToList();
        var reports = await (
            from application in db.InventoryAuditStockApplications
            join audit in db.InventoryAuditTasks on application.TaskId equals audit.TaskId
            where reportIds.Contains(application.ReportId)
            select new { application.ReportId, audit.ReportsJson })
            .ToDictionaryAsync(row => row.ReportId, row => row.ReportsJson, ct);

        var messages = new List<string>();
        foreach (var item in missing)
        {
            var name = $"{item.BrandName} {item.ModelName}".Trim();
            var staff = string.IsNullOrWhiteSpace(item.FullName) ? item.Username : item.FullName;
            var time = new DateTimeOffset(DateTime.SpecifyKind(item.TransactionDate, DateTimeKind.Utc));
            var timeLabel = "ghi nhận kết quả lúc";
            if (ReportId(item.Notes) is string id && reports.TryGetValue(id, out var json))
            {
                var report = JsonNode.Parse(json)?.AsArray().FirstOrDefault(node => node?["id"]?.ToString() == id);
                if (DateTimeOffset.TryParse(report?["submittedAt"]?.ToString(), out var submittedAt))
                {
                    time = submittedAt;
                    timeLabel = "gửi báo cáo lúc";
                }
            }

            var localTime = time.ToOffset(TimeSpan.FromHours(7));
            messages.Add($"Đàn {(name.Length > 0 ? name : item.InventoryNumber)} (serial {item.SerialNumber ?? item.InventoryNumber}) "
                + $"không được tìm thấy khi kiểm kê. Người kiểm kê: {staff}, {timeLabel} {localTime:HH:mm:ss dd/MM/yyyy} (giờ Việt Nam).");
        }
        return string.Join(" ", messages) + " Vui lòng bỏ chọn đàn này trước khi gửi đơn.";
    }

    private static string? ReportId(string? notes)
    {
        const string marker = ", báo cáo ";
        var start = notes?.IndexOf(marker, StringComparison.Ordinal) ?? -1;
        return start < 0 ? null : notes![(start + marker.Length)..].Split('.')[0].Trim();
    }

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
                if (instrument != null && !instrument.LocationId.HasValue)
                {
                    var conflict = await GetAuditConflictAsync([instrumentId], ct);
                    if (conflict != null)
                    {
                        return (false, conflict);
                    }
                }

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
