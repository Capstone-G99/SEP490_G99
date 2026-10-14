using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/reports")]
[Authorize]
public sealed class ReportsController : ControllerBase
{
    private readonly PianoBeautyDbContext _db;
    public ReportsController(PianoBeautyDbContext db) => _db = db;

    [HttpGet("inventory-summary")]
    public async Task<IActionResult> GetInventorySummary(
        [FromQuery] DateTime from,
        [FromQuery] DateTime to,
        [FromQuery] string groupBy = "day",
        CancellationToken cancellationToken = default)
    {
        if (from == default || to == default || from.Date > to.Date)
            return BadRequest(new { error = new { code = "INVALID_DATE_RANGE", message = "Khoảng ngày không hợp lệ" } });

        var fromDate = from.Date;
        var toExclusive = to.Date.AddDays(1);

        var receivedByDay = await _db.ReceivingQuantityEntries.AsNoTracking()
            .Where(entry => entry.ReceivingRecord.ReceivedDate >= fromDate
                && entry.ReceivingRecord.ReceivedDate < toExclusive)
            .GroupBy(entry => entry.ReceivingRecord.ReceivedDate.Date)
            .Select(group => new { Date = group.Key, Count = group.Sum(entry => entry.Quantity) })
            .ToDictionaryAsync(item => item.Date, item => item.Count, cancellationToken);

        // Older receiving data predates quantity entries. Count its materialised
        // instruments only when the record has no physical-arrival entries.
        var legacyReceivedByDay = await _db.ReceivingInstruments.AsNoTracking()
            .Where(item => item.MaterialisedInstrumentId != null
                && !item.ReceivingRecord.QuantityEntries.Any()
                && item.ReceivingRecord.ReceivedDate >= fromDate
                && item.ReceivingRecord.ReceivedDate < toExclusive)
            .GroupBy(item => item.ReceivingRecord.ReceivedDate.Date)
            .Select(group => new { Date = group.Key, Count = group.Count() })
            .ToListAsync(cancellationToken);

        foreach (var legacy in legacyReceivedByDay)
            receivedByDay[legacy.Date] = receivedByDay.GetValueOrDefault(legacy.Date) + legacy.Count;

        var outboundByDay = await _db.OutboundOrderItems.AsNoTracking()
            .Where(item => item.ReplacedByItemId == null
                && item.OutboundOrder.Status == "Completed"
                && item.OutboundOrder.OutboundDate >= fromDate
                && item.OutboundOrder.OutboundDate < toExclusive)
            .GroupBy(item => item.OutboundOrder.OutboundDate.Date)
            .Select(group => new { Date = group.Key, Count = group.Count() })
            .ToDictionaryAsync(item => item.Date, item => item.Count, cancellationToken);

        var flow = BuildFlow(fromDate, to.Date, groupBy, receivedByDay, outboundByDay);
        var receivedCount = receivedByDay.Values.Sum();
        var outboundCount = outboundByDay.Values.Sum();

        var usedWaitingRepairCount = await _db.Instruments.AsNoTracking()
            .CountAsync(instrument => instrument.Condition == "Used"
                && instrument.Status == "Out-for-repair", cancellationToken);

        var instrumentStockGroups = await _db.Instruments.AsNoTracking()
            .Where(instrument => instrument.Status != "Sold"
                && instrument.Status != "Scrapped"
                && instrument.Status != "Lost")
            .GroupBy(instrument => instrument.InstrumentType.TypeName)
            .Select(group => new { Name = group.Key, Count = group.Count() })
            .OrderByDescending(group => group.Count)
            .ToListAsync(cancellationToken);

        var sparePartStock = await _db.SpareParts.AsNoTracking()
            .SumAsync(part => (int?)part.StockQuantity, cancellationToken) ?? 0;

        var stockComposition = instrumentStockGroups
            .Select(group => new { name = group.Name, count = group.Count })
            .ToList();
        if (sparePartStock > 0)
            stockComposition.Add(new { name = "Linh kiện", count = sparePartStock });
        var stockTotal = stockComposition.Sum(group => group.count);

        return Ok(new
        {
            from = fromDate,
            to = to.Date,
            receivedCount,
            outboundCount,
            usedWaitingRepairCount,
            flow,
            stockTotal,
            stockComposition
        });
    }

    private static IReadOnlyList<object> BuildFlow(
        DateTime from,
        DateTime to,
        string groupBy,
        IReadOnlyDictionary<DateTime, int> inbound,
        IReadOnlyDictionary<DateTime, int> outbound)
    {
        var result = new List<object>();
        var grouping = groupBy.Trim().ToLowerInvariant();

        if (grouping == "month")
        {
            var cursor = new DateTime(from.Year, from.Month, 1);
            while (cursor <= to)
            {
                var next = cursor.AddMonths(1);
                var end = next.AddDays(-1) < to ? next.AddDays(-1) : to;
                var start = cursor < from ? from : cursor;
                result.Add(new
                {
                    label = $"T{cursor.Month}/{cursor.Year}",
                    inbound = SumRange(inbound, start, end),
                    outbound = SumRange(outbound, start, end)
                });
                cursor = next;
            }
            return result;
        }

        if (grouping == "week")
        {
            for (var cursor = from; cursor <= to; cursor = cursor.AddDays(7))
            {
                var end = cursor.AddDays(6) < to ? cursor.AddDays(6) : to;
                result.Add(new
                {
                    label = $"{cursor:dd/MM}–{end:dd/MM}",
                    inbound = SumRange(inbound, cursor, end),
                    outbound = SumRange(outbound, cursor, end)
                });
            }
            return result;
        }

        for (var cursor = from; cursor <= to; cursor = cursor.AddDays(1))
        {
            inbound.TryGetValue(cursor, out var received);
            outbound.TryGetValue(cursor, out var shipped);
            result.Add(new { label = $"{cursor:dd/MM}", inbound = received, outbound = shipped });
        }
        return result;
    }

    private static int SumRange(IReadOnlyDictionary<DateTime, int> values, DateTime from, DateTime to) =>
        values.Where(item => item.Key >= from && item.Key <= to).Sum(item => item.Value);
}
