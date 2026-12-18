using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Reports;
using Microsoft.EntityFrameworkCore;
using System.Text.Json.Nodes;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class ReportsRepository : IReportsRepository
{
    private readonly PianoBeautyDbContext _db;
    private readonly InventoryAuditStore _auditStore;
    public ReportsRepository(PianoBeautyDbContext db, InventoryAuditStore auditStore)
    {
        _db = db;
        _auditStore = auditStore;
    }

    private static string Text(JsonObject value, string key)
    {
        return value[key]?.ToString() ?? "";
    }
    private static DateTime? JsonDate(JsonObject value, params string[] keys)
    {
        foreach (var key in keys)
        {
            if (DateTime.TryParse(Text(value, key), out var parsed))
            {
                return parsed;
            }
        }

        return null;
    }

    public async Task<OperationOutcome> GetInventorySummaryAsync(
        DateTime from,
        DateTime to,
        string groupBy,
        CancellationToken cancellationToken)
    {
        if (from == default || to == default || from.Date > to.Date)
        {
            return OperationOutcome.Invalid(new
            {
                error = new
                {
                    code = "INVALID_DATE_RANGE",
                    message = "Khoảng ngày không hợp lệ"
                }
            });
        }

        var fromDate = from.Date;
        var toExclusive = to.Date.AddDays(1);

        var receivedByDay = await _db.ReceivingQuantityEntries
            .AsNoTracking()
            .Where(entry => entry.ReceivingRecord.ReceivedDate >= fromDate
                && entry.ReceivingRecord.ReceivedDate < toExclusive)
            .GroupBy(entry => entry.ReceivingRecord.ReceivedDate.Date)
            .Select(group => new { Date = group.Key, Count = group.Sum(entry => entry.Quantity) })
            .ToDictionaryAsync(item => item.Date, item => item.Count, cancellationToken);

        // Older receiving data predates quantity entries. Count its materialised
        // instruments only when the record has no physical-arrival entries.
        var legacyReceivedByDay = await _db.ReceivingInstruments
            .AsNoTracking()
            .Where(item => item.MaterialisedInstrumentId != null
                && !item.ReceivingRecord.QuantityEntries.Any()
                && item.ReceivingRecord.ReceivedDate >= fromDate
                && item.ReceivingRecord.ReceivedDate < toExclusive)
            .GroupBy(item => item.ReceivingRecord.ReceivedDate.Date)
            .Select(group => new { Date = group.Key, Count = group.Count() })
            .ToListAsync(cancellationToken);

        foreach (var legacy in legacyReceivedByDay)
        {
            receivedByDay[legacy.Date] = receivedByDay.GetValueOrDefault(legacy.Date) + legacy.Count;
        }

        var outboundByDay = await _db.OutboundOrderItems
            .AsNoTracking()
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

        var usedWaitingRepairCount = await _db.Instruments
            .AsNoTracking()
            .CountAsync(instrument => instrument.Condition == "Used"
                && instrument.Status == "Out-for-repair", cancellationToken);

        var instrumentStockGroups = await _db.Instruments
            .AsNoTracking()
            .Where(instrument => instrument.Status != "Sold"
                && instrument.Status != "Scrapped"
                && instrument.Status != "Lost")
            .GroupBy(instrument => instrument.InstrumentType.TypeName)
            .Select(group => new { Name = group.Key, Count = group.Count() })
            .OrderByDescending(group => group.Count)
            .ToListAsync(cancellationToken);

        var sparePartStock = await _db.SpareParts
            .AsNoTracking()
            .SumAsync(part => (int?)part.StockQuantity, cancellationToken) ?? 0;

        var stockComposition = instrumentStockGroups
            .Select(group => new { name = group.Name, count = group.Count })
            .ToList();
        if (sparePartStock > 0)
        {
            stockComposition.Add(new
            {
                name = "Linh kiện",
                count = sparePartStock
            });
        }

        var stockTotal = stockComposition.Sum(group => group.count);

        var receivingActivities = await _db.ReceivingRecords
            .AsNoTracking()
            .Where(record => record.ReceivedDate >= fromDate && record.ReceivedDate < toExclusive)
            .Select(record => new
            {
                code = record.ReceivingCode,
                type = "Nhập hàng",
                description = (record.ContainerName ?? "Phiếu nhập kho") + " · " + record.QuantityEntries.Sum(entry => (int?)entry.Quantity).GetValueOrDefault() + " sản phẩm",
                occurredAt = record.ReceivedDate,
                status = record.Status
            })
                .ToListAsync(cancellationToken);

        var outboundActivities = await _db.OutboundOrders
            .AsNoTracking()
            .Where(order => order.OutboundDate >= fromDate && order.OutboundDate < toExclusive)
            .Select(order => new
            {
                code = order.OrderCode,
                type = "Xuất hàng",
                description = order.SalesChannel + " · " + order.Items.Count(item => item.ReplacedByItemId == null) + " sản phẩm",
                occurredAt = order.OutboundDate,
                status = order.Status
            })
                .ToListAsync(cancellationToken);

        var repairActivities = await _db.RepairOrders
            .AsNoTracking()
            .Where(order => order.CreatedAt >= fromDate && order.CreatedAt < toExclusive)
            .Select(order => new
            {
                code = "SC-" + order.RepairOrderId,
                type = "Sửa chữa",
                description = order.Instrument.Model.ModelName + " · SN " + (order.Instrument.SerialNumber ?? "—"),
                occurredAt = order.CreatedAt,
                status = order.Status
            })
                .ToListAsync(cancellationToken);

        var repairTotal = repairActivities.Count;
        var repairCompleted = repairActivities.Count(item => item.status is "Completed" or "Đã hoàn thành");
        var repairInProgress = repairTotal - repairCompleted;

        var auditData = await _auditStore.Access(state =>
        {
            var tasks = state.Tasks
                .Select(task => new { task, date = JsonDate(task, "createdAt") })
                .Where(item => item.date >= fromDate && item.date < toExclusive)
                    .ToList();
            var activities = tasks
                .Select(item => new
            {
                code = Text(item.task, "id"),
                type = "Kiểm kê",
                description = Text(item.task, "title"),
                occurredAt = item.date!.Value,
                status = Text(item.task, "status")
            })
                .ToList();
            return Task.FromResult(new
            {
                total = tasks.Count,
                completed = tasks.Count(item => Text(item.task, "status") is "approved" or "completed"),
                pendingReview = tasks.Count(item => Text(item.task, "status") == "submitted"),
                overdue = tasks.Count(item => Text(item.task, "isOverdue").Equals("true", StringComparison.OrdinalIgnoreCase)
                    || (DateOnly.TryParse(Text(item.task, "deadline"), out var deadline)
                        && deadline < DateOnly.FromDateTime(DateTime.UtcNow)
                        && Text(item.task, "status") is not ("approved" or "completed" or "cancelled" or "canceled"))),
                activities
            });
        });

        var activities = receivingActivities
            .Select(item => new { item.code, item.type, item.description, item.occurredAt, item.status })
            .Concat(outboundActivities.Select(item => new { item.code, item.type, item.description, item.occurredAt, item.status }))
            .Concat(repairActivities.Select(item => new { item.code, item.type, item.description, item.occurredAt, item.status }))
            .Concat(auditData.activities.Select(item => new { item.code, item.type, item.description, item.occurredAt, item.status }))
            .OrderByDescending(item => item.occurredAt)
            .Take(500)
            .ToList();

        return OperationOutcome.Success(new
        {
            from = fromDate,
            to = to.Date,
            receivedCount,
            outboundCount,
            usedWaitingRepairCount,
            operations = new
            {
                inbound = new
                {
                    records = receivingActivities.Count,
                    quantity = receivedCount,
                    completed = receivingActivities.Count(item => item.status == "Completed")
                },
                outbound = new
                {
                    records = outboundActivities.Count,
                    quantity = outboundCount,
                    completed = outboundActivities.Count(item => item.status == "Completed")
                },
                repair = new
                {
                    total = repairTotal,
                    completed = repairCompleted,
                    inProgress = repairInProgress
                },
                audit = new
                {
                    auditData.total,
                    auditData.completed,
                    auditData.pendingReview,
                    auditData.overdue
                }
            },
            activities,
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
            result.Add(new
            {
                label = $"{cursor:dd/MM}",
                inbound = received,
                outbound = shipped
            });
        }
        return result;
    }

    private static int SumRange(IReadOnlyDictionary<DateTime, int> values, DateTime from, DateTime to)
    {
        return values
            .Where(item => item.Key >= from && item.Key <= to)
            .Sum(item => item.Value);
    }
}
