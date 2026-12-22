using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

public static class WorkshopSparePartIssues
{
    public static async Task<Dictionary<long, decimal>> PendingQuantitiesAsync(
        PianoBeautyDbContext db, List<long> ids, CancellationToken ct)
    {
        if (ids.Count == 0) return new();
        var pending = from line in db.SparePartIssueItems
                      join detail in db.RepairDetails on line.Issue.RepairDetailId equals (long?)detail.RepairDetailId
                      where ids.Contains(line.SparePartId)
                          && line.Issue.Source == SparePartIssue.Workshop
                          && line.Issue.Status == SparePartIssue.Pending && line.Issue.IssuedAt == null
                          && detail.Status == "APPROVED" && detail.RepairOrder.Status == "APPROVED"
                          && !detail.RepairOrder.IsMaterialsIssued
                      group line by line.SparePartId into g
                      select new { Id = g.Key, Quantity = g.Sum(x => x.RequestedQuantity) };
        return await pending.ToDictionaryAsync(x => x.Id, x => x.Quantity, ct);
    }

    public static async Task<SparePartIssueItem> GetLineAsync(
        PianoBeautyDbContext db,
        RepairPart part,
        long? actorId,
            CancellationToken ct)
    {
        var detail = part.RepairDetail ?? await db.RepairDetails
            .Include(d => d.RepairOrder)
            .SingleAsync(d => d.RepairDetailId == part.RepairDetailId, ct);
        var order = detail.RepairOrder ?? await db.RepairOrders.SingleAsync(o => o.RepairOrderId == detail.RepairOrderId, ct);
        var issue = db.SparePartIssues.Local.FirstOrDefault(i => i.RepairDetailId == detail.RepairDetailId)
            ?? await db.SparePartIssues
                .Include(i => i.Items)
                .SingleOrDefaultAsync(i => i.RepairDetailId == detail.RepairDetailId, ct);
        if (issue == null)
        {
            var earlierRounds = await db.RepairDetails.CountAsync(d => d.RepairOrderId == detail.RepairOrderId
                && d.RepairDetailId < detail.RepairDetailId, ct);
            issue = new SparePartIssue
            {
                SlipCode = $"XK-LK-{order.RepairOrderId}" + (earlierRounds == 0 ? "" : $".{earlierRounds + 1}"),
                Source = SparePartIssue.Workshop,
                RepairDetailId = detail.RepairDetailId,
                TechnicianId = order.TechnicianId,
                CreatedByUserId = actorId,
                CreatedAt = DateTime.UtcNow
            };
            db.SparePartIssues.Add(issue);
        }
        else if (issue.Status == SparePartIssue.Cancelled && issue.IssuedAt == null)
        {
            issue.Status = SparePartIssue.Pending;
            issue.Revision++;
        }
        var line = issue.Items.SingleOrDefault(i => i.RepairPartId == part.RepairPartId);
        if (line == null)
        {
            line = new SparePartIssueItem { Issue = issue, RepairPartId = part.RepairPartId, SparePartId = part.SparePartId!.Value };
            issue.Items.Add(line);
        }
        line.RequestedQuantity = part.Quantity;
        return line;
    }
}
