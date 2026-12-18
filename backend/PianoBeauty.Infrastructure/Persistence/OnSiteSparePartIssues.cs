using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

public static class OnSiteSparePartIssues
{
    public static IQueryable<SparePartIssue> Query(PianoBeautyDbContext db)
    {
        return db.SparePartIssues
            .Where(i => i.Source == SparePartIssue.OnSite)
            .Include(i => i.Items)
                .ThenInclude(i => i.SparePart)
            .Include(i => i.Items)
                .ThenInclude(i => i.Allocations)
                .ThenInclude(a => a.Lot);
    }

    public static JsonObject? WithParts(JsonObject? repair, IEnumerable<SparePartIssue>? issues)
    {
        if (repair?["status"]?.ToString() is "Requested" or "Assigned")
        {
            foreach (var field in new[] { "sparePartIssueId", "pickingSlipCode", "issuedParts", "stockIssued", "issuedAt", "issuedByUserId", "issuedBy", "noPartsNeeded", "parts", "partsReturnedAt", "partsReturnedByUserId", "sparePartsReturned", "hasSurplusParts" })
            {
                repair.Remove(field);
            }

            return repair;
        }
        var id = repair?["sparePartIssueId"]?.ToString();
        var code = repair?["pickingSlipCode"]?.ToString();
        var issue = id == null
            ? issues?.SingleOrDefault(i => i.SlipCode == code)
            : issues?.SingleOrDefault(i => i.SparePartIssueId == id);
        if (repair == null || issue == null)
        {
            return repair;
        }

        repair["sparePartIssueId"] = issue.SparePartIssueId;
        repair["issuedParts"] = new JsonArray(issue.Items
            .OrderBy(i => i.SparePartIssueItemId)
            .Select(i => (JsonNode?)IssueLine(i))
                .ToArray());
        if (issue.Items
            .SelectMany(i => i.Allocations)
            .Any(a => a.UsedQuantity.HasValue))
        {
            repair["parts"] = new JsonArray(issue.Items
                .Select(i => (JsonNode?)new JsonObject
            {
                ["sparePartId"] = i.SparePartId,
                ["partName"] = i.SparePart.PartName,
                ["partCode"] = i.SparePart.PartCode,
                ["issuedQuantity"] = (long)i.IssuedQuantity,
                ["usedQuantity"] = i.Allocations.Sum(a => (long)(a.UsedQuantity ?? 0)),
                ["surplusQuantity"] = i.IssuedQuantity - i.Allocations.Sum(a => (long)(a.UsedQuantity ?? 0)),
                ["unitCost"] = UnitCost(i)
            })
                .ToArray());
        }

        return repair;
    }

    private static JsonObject IssueLine(SparePartIssueItem item)
    {
        return new()
        {
            ["sparePartId"] = item.SparePartId,
            ["partName"] = item.SparePart.PartName,
            ["partCode"] = item.SparePart.PartCode,
            ["quantity"] = (long)item.IssuedQuantity,
            ["unitCost"] = UnitCost(item),
            ["allocations"] = new JsonArray(item.Allocations
                .OrderBy(a => a.RepairMaterialAllocationId)
            .Select(a => (JsonNode?)new JsonObject
            {
                ["lotId"] = a.SparePartLotId,
                ["quantity"] = (long)a.Quantity,
                ["unitCost"] = a.UnitCost,
                ["locationId"] = a.LocationId ?? a.Lot?.LocationId,
                ["containerName"] = a.Lot?.ContainerName
            })
                .ToArray())
        };
    }

    private static decimal UnitCost(SparePartIssueItem item)
    {
        return item.IssuedQuantity == 0 ? 0 : item.Allocations.Sum(a => a.Quantity * a.UnitCost) / item.IssuedQuantity;
    }
}
