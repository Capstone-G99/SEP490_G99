using DispatchResult = PianoBeauty.Application.Common.Models.Result<PianoBeauty.Application.Features.Inventory.DTOs.DispatchOrderResponseDto>;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;
using System.Text.Json.Nodes;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Inventory.Queries;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

internal sealed partial class DispatchOrderOperations(
    PianoBeautyDbContext db,
    ICurrentUserService actor,
    DispatchOrderActorDto caller)
{
    private const string DefaultError = "KhÃ´ng thá»ƒ xá»­ lÃ½ yÃªu cáº§u xuáº¥t kho.";

    private static DispatchResult Ok(object value)
    {
        return DispatchResult.Success(new(Value: value));
    }
    private static DispatchResult Ok()
    {
        return DispatchResult.Success(new(IsEmpty: true));
    }
    private static DispatchResult BadRequest(string message)
    {
        return DispatchResult.Failure(message, 400);
    }
    private static DispatchResult Conflict(string message)
    {
        return DispatchResult.Failure(message, 409);
    }
    private static DispatchResult NotFound()
    {
        return DispatchResult.Failure(DefaultError, 404);
    }
    private static DispatchResult Forbid()
    {
        return DispatchResult.Failure(DefaultError, 403);
    }
    private static DispatchResult Unauthorized()
    {
        return DispatchResult.Failure(DefaultError, 401);
    }

    internal Task<bool> SaleOwnsDispatch(long id, CancellationToken ct)
    {
        return actor.UserId is long userId
        ? db.DispatchOrders.AnyAsync(d => d.DispatchOrderId == id && d.OutboundOrder.CreatedBy == userId, ct)
        : Task.FromResult(false);
    }
    private static JsonObject? ItemRefund(DispatchOrder dispatch, long instrumentId)
    {
        return (DispatchOrderCompletionPolicy.ReadSection(dispatch.OutboundOrder.WorkflowData, "REFUND_CONFIRMATION")?["items"] as JsonArray)?
            .OfType<JsonObject>().FirstOrDefault(item => JsonInteger(item["instrumentId"]) == instrumentId);
    }

    public async Task<DispatchResult> ConfirmRefundItems(long id, ConfirmDispatchRefundDto input, CancellationToken ct)
    {
        if (actor.UserId == null)
        {
            return Unauthorized();
        }

        if (!new[] { "BUSINESS_OWNER", "ADMIN", "MANAGER", "WAREHOUSE_MANAGER", "ACCOUNTANT", "SALE_STAFF", "SALE" }.Any(caller.Roles.Contains))
        {
            return Forbid();
        }

        if (input.InstrumentIds == null || input.InstrumentIds.Count == 0 || input.InstrumentIds.Distinct().Count() != input.InstrumentIds.Count)
        {
            return BadRequest("Chọn các đàn cần xác nhận hoàn tiền, không chọn trùng.");
        }

        DispatchResult? failure = null;
        DispatchOrder? dispatch = null;
        await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            await using var transaction = await db.Database.BeginTransactionAsync(ct);
            db.ChangeTracker.Clear();
            failure = null;
            dispatch = await Query().SingleOrDefaultAsync(d => d.DispatchOrderId == id, ct);
            if (dispatch == null)
            {
                failure = NotFound();
                return;
            }
            if (dispatch.Revision != input.Revision)
            {
                failure = Conflict("Đơn đã thay đổi. Vui lòng tải lại.");
                return;
            }
            if (dispatch.Status is not ("Returned" or "Returning") || dispatch.PaymentStatus is not ("Paid" or "Deposit"))
            {
                failure = Conflict("Chỉ xác nhận hoàn tiền cho đàn đã nhận hoàn của đơn đã thu tiền/cọc.");
                return;
            }
            var shipped = dispatch.OutboundOrder.Items
                .Where(item => !item.ReplacedByItemId.HasValue
                && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true
                && (item.WasIssued || item.Status == "pass"))
                    .ToList();
            var selected = shipped
                .Where(item => input.InstrumentIds.Contains(item.InstrumentId))
                .ToList();
            if (selected.Count != input.InstrumentIds.Count)
            {
                failure = BadRequest("Đàn không thuộc đơn xuất này.");
                return;
            }
            var rowIds = selected.Select(item => item.OutboundOrderItemId).ToList();
            var returns = await db.CustomerReturns
                .Where(row => rowIds.Contains(row.OutboundOrderItemId))
                .ToListAsync(ct);
            foreach (var item in selected)
            {
                var received = returns.FirstOrDefault(row => row.OutboundOrderItemId == item.OutboundOrderItemId);
                var original = InventoryLifecycle.NormalizeCondition(item.IssuedCondition ?? item.Instrument.Condition);
                if (original == "Unrepairable" || item.Notes?.Contains("[CUSTOMER_RETURN_RECEIVED]", StringComparison.Ordinal) != true
                    || received?.ReceivedAt == null || item.Instrument.Status == "PendingInspection"
                    || (original == "New" && received.Status != "Inspected"))
                {
                    failure = Conflict("Đàn chưa nhận hoàn/kiểm tra xong hoặc là hàng thanh lý bán ra.");
                    return;
                }
                if (ItemRefund(dispatch, item.InstrumentId) != null)
                {
                    failure = Conflict("Đàn đã được xác nhận hoàn tiền trước đó.");
                    return;
                }
            }
            var now = DateTime.UtcNow;
            var name = await db.Users
                .Where(user => user.UserId == actor.UserId)
                .Select(user => user.FullName ?? user.Username)
                .FirstOrDefaultAsync(ct);
            var confirmation = DispatchOrderCompletionPolicy.ReadSection(dispatch.OutboundOrder.WorkflowData, "REFUND_CONFIRMATION") ?? new JsonObject();
            var records = confirmation["items"] as JsonArray ?? new JsonArray();
            if (confirmation["items"] == null)
            {
                confirmation["items"] = records;
            }

            foreach (var item in selected)
            {
                records.Add(new JsonObject
                {
                    ["instrumentId"] = item.InstrumentId,
                    ["outboundOrderItemId"] = item.OutboundOrderItemId,
                    ["serialNumber"] = item.Instrument.SerialNumber,
                    ["refundConfirmedAt"] = now,
                    ["refundConfirmedByUserId"] = actor.UserId.Value,
                    ["refundConfirmedBy"] = name
                });
            }

            var allRefunded = shipped.All(item => records.Any(record => JsonInteger(record?["instrumentId"]) == item.InstrumentId));
            confirmation["status"] = allRefunded ? "Refunded" : "PartiallyRefunded";
            dispatch.OutboundOrder.WorkflowData = UpsertSection(dispatch.OutboundOrder.WorkflowData, "REFUND_CONFIRMATION", confirmation.ToJsonString());
            if (allRefunded)
            {
                dispatch.PaymentStatus = "Refunded";
            }

            dispatch.UpdatedAt = now;
            dispatch.Revision++;
            dispatch.OutboundOrder.UpdatedAt = now;
            dispatch.OutboundOrder.Revision++;
            db.BusinessAuditEntries.Add(new BusinessAuditEntry
            {
                EntityType = "DispatchOrder",
                EntityId = id,
                Action = "ConfirmItemRefund",
                BeforeValue = "Unconfirmed",
                AfterValue = string.Join(",", input.InstrumentIds),
                PerformedBy = actor.UserId.Value
            });
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
        });
        return failure ?? Ok(View(dispatch!));
    }

    private static long? JsonInteger(JsonNode? node)
    {
        return node is JsonValue value && value.TryGetValue<long>(out var number) ? number : null;
    }

    private DispatchResult? NormalizeInstrumentRepairReports(DispatchOrder dispatch, JsonObject previous, JsonObject repair)
    {
        var items = dispatch.OutboundOrder.Items
            .Where(i => !i.ReplacedByItemId.HasValue
            && i.Notes?.Contains("[REMOVED_FROM_HANDOVER]") != true && (i.WasIssued || i.Status == "pass"))
            .Where(i => previous["instrumentIds"] is not JsonArray selected || selected.Any(id => JsonInteger(id) == i.InstrumentId))
                .ToList();
        if (repair["instrumentReports"] is not JsonArray reports)
        {
            return items.Count > 1 ? BadRequest("Cần báo cáo kết quả và linh kiện thực dùng cho từng đàn được giao sửa.") : null;
        }

        if (reports.Count != items.Count || reports.Select(r => JsonInteger(r?["instrumentId"])).Distinct().Count() != items.Count
                    || reports.Any(r => !items.Any(i => i.InstrumentId == JsonInteger(r?["instrumentId"]))))
        {
            return BadRequest("Báo cáo phải có đầy đủ và đúng các đàn được giao, mỗi đàn một kết quả.");
        }

        var issued = previous["issuedParts"] as JsonArray ?? new JsonArray();
        var totals = issued.ToDictionary(p => JsonInteger(p?["sparePartId"])!.Value, _ => 0L);
        var normalized = new JsonArray();
        foreach (var node in reports)
        {
            if (node is not JsonObject report || report["repairResult"]?.ToString() is not ("Repaired" or "Unrepairable")
                || string.IsNullOrWhiteSpace(report["reportNotes"]?.ToString()) || report["parts"] is not JsonArray parts
                || parts.Count != issued.Count || parts.Select(p => JsonInteger(p?["sparePartId"])).Distinct().Count() != parts.Count)
            {
                return BadRequest("Nhập kết quả, nội dung công việc/lý do và số linh kiện thực dùng cho từng đàn.");
            }

            var instrument = items.Single(i => i.InstrumentId == JsonInteger(report["instrumentId"])).Instrument;
            var normalizedParts = new JsonArray();
            foreach (var part in parts)
            {
                var id = JsonInteger(part?["sparePartId"]);
                var used = JsonInteger(part?["usedQuantity"]);
                if (!id.HasValue || !totals.ContainsKey(id.Value) || used is null or < 0 or > int.MaxValue)
                {
                    return BadRequest("Linh kiện hoặc số lượng thực dùng theo đàn không hợp lệ.");
                }

                totals[id.Value] += used.Value;
                var source = issued.Single(p => JsonInteger(p?["sparePartId"]) == id);
                if (totals[id.Value] > JsonInteger(source?["quantity"]))
                {
                    return BadRequest("Tổng linh kiện dùng cho các đàn vượt số đã xuất mang theo.");
                }

                normalizedParts.Add(new JsonObject
                {
                    ["sparePartId"] = id.Value,
                    ["usedQuantity"] = used.Value,
                    ["partName"] = source!["partName"]?.DeepClone(),
                    ["partCode"] = source["partCode"]?.DeepClone(),
                    ["note"] = part?["note"]?.ToString() ?? ""
                });
            }
            normalized.Add(new JsonObject
            {
                ["instrumentId"] = instrument.InstrumentId,
                ["serialNumber"] = instrument.SerialNumber,
                ["modelName"] = instrument.Model.ModelName,
                ["repairResult"] = report["repairResult"]!.ToString(),
                ["reportNotes"] = report["reportNotes"]!.ToString().Trim(),
                ["parts"] = normalizedParts
            });
        }
        repair["instrumentReports"] = normalized;
        repair["repairResult"] = normalized.All(r => r!["repairResult"]!.ToString() == "Repaired") ? "Repaired" : "Unrepairable";
        repair["parts"] = new JsonArray(issued
            .Select(p => (JsonNode?)new JsonObject
        {
            ["sparePartId"] = JsonInteger(p?["sparePartId"])!.Value,
            ["partName"] = p!["partName"]?.DeepClone(),
            ["partCode"] = p["partCode"]?.DeepClone(),
            ["usedQuantity"] = totals[JsonInteger(p["sparePartId"])!.Value]
        })
            .ToArray());
        repair["reportNotes"] = string.Join("\n", normalized.Select(r => $"Serial {r!["serialNumber"]}: {r["reportNotes"]}"));
        repair["reportedAt"] = DateTime.UtcNow;
        repair["approvedAt"] = DateTime.UtcNow;
        return null;
    }

    private async Task<DispatchResult?> UpdateOnSiteStockAsync(
        DispatchOrder dispatch,
        JsonObject repair,
        bool issueRequested,
        CancellationToken ct)
    {
        var previous = DispatchOrderCompletionPolicy.ReadSection(dispatch.OutboundOrder.WorkflowData, "ON_SITE_REPAIR");
        var previousIssueId = previous?["sparePartIssueId"]?.ToString();
        var previousSlipCode = previous?["pickingSlipCode"]?.ToString();
        var previousIssue = previousIssueId == null && previousSlipCode == null ? null : await OnSiteSparePartIssues
            .Query(db)
            .SingleOrDefaultAsync(i => i.DispatchOrderId == dispatch.DispatchOrderId
                && (previousIssueId == null ? i.SlipCode == previousSlipCode : i.SparePartIssueId == previousIssueId), ct);
        OnSiteSparePartIssues.WithParts(previous, previousIssue == null ? [] : [previousIssue]);
        repair.Remove("sparePartIssueId");
        var status = repair["status"]?.ToString();
        var wasIssued = status is not ("Requested" or "Assigned") && previous?["stockIssued"]?.ToString() == "true";
        if (status is "Requested" or "Assigned")
        {
            OnSiteSparePartIssues.WithParts(repair, []);
        }

        if (status == "Approved" && previous?["status"]?.ToString() == "Assigned" && !wasIssued)
        {
            return Conflict("Vui lòng chọn linh kiện mang theo hoặc xác nhận không cần linh kiện trước khi báo cáo.");
        }

        if (status == "Approved" && previous != null && previous["status"]?.ToString() != "Approved")
        {
            var invalidReports = NormalizeInstrumentRepairReports(dispatch, previous, repair);
            if (invalidReports != null)
            {
                return invalidReports;
            }
        }
        var issuing = status == "MaterialsIssued" && (previous?["status"]?.ToString() == "Assigned" || issueRequested);
        if (issueRequested && !issuing)
        {
            return Conflict("Phiếu không còn ở bước xuất linh kiện mang theo.");
        }

        if (issuing || (wasIssued && status is "Approved" or "Reported"))
        {
            var manager = new[] { "BUSINESS_OWNER", "ADMIN", "MANAGER", "WAREHOUSE_MANAGER" }.Any(caller.Roles.Contains);
            if (!manager && (!new[] { "REPAIR_TECHNICIAN", "TECHNICIAN" }.Any(caller.Roles.Contains)
                || previous?["staffId"]?.ToString() != actor.UserId?.ToString()))
            {
                return Forbid();
            }
        }
        if (issuing)
        {
            if (dispatch.Status is not ("Delivering" or "Delivered"))
            {
                return Conflict("Không xuất linh kiện khi đơn đang hoàn hàng hoặc chưa giao đi.");
            }

            if (wasIssued)
            {
                return Conflict("Phiếu đã được trừ kho. Vui lòng tải lại nhiệm vụ.");
            }

            if (previous?["status"]?.ToString() is not ("Assigned" or "MaterialsIssued"))
            {
                return Conflict("Nhiệm vụ không còn ở bước lấy linh kiện.");
            }

            var parts = repair["issuedParts"] as JsonArray ?? new JsonArray();
            var noParts = repair["noPartsNeeded"]?.ToString() == "true";
            if ((noParts && parts.Count > 0) || (!noParts && parts.Count == 0))
            {
                return BadRequest("Chọn linh kiện mang theo hoặc xác nhận không cần linh kiện.");
            }

            var plan = new List<(SparePart Part, int Quantity, JsonObject Row, List<SparePartLot> Lots)>();
            var ids = new HashSet<long>();
            foreach (var node in parts)
            {
                var id = JsonInteger(node?["sparePartId"]);
                var quantity = JsonInteger(node?["quantity"]);
                if (node is not JsonObject row || !id.HasValue || !ids.Add(id.Value) || quantity is null or <= 0 or > int.MaxValue)
                {
                    return BadRequest("Danh sách linh kiện không hợp lệ hoặc trùng; số lượng phải là số nguyên dương.");
                }

                var part = await db.SpareParts.SingleOrDefaultAsync(p => p.SparePartId == id, ct);
                if (part == null || part.StockQuantity < quantity)
                {
                    return Conflict("Linh kiện không tồn tại hoặc không đủ tồn kho. Vui lòng tải lại danh sách.");
                }

                var lots = await db.SparePartLots
                    .Where(l => l.SparePartId == id && l.RemainingQuantity > 0)
                                    .OrderBy(l => l.ReceivedAt)
                                        .ThenBy(l => l.SparePartLotId)
                                        .ToListAsync(ct);
                if (lots.Sum(l => (long)l.RemainingQuantity) > part.StockQuantity)
                {
                    return Conflict("Tồn kho linh kiện và tồn theo lô chưa khớp. Vui lòng kiểm tra lại kho.");
                }

                plan.Add((part, (int)quantity.Value, row, lots));
            }
            var locIds = plan
                .SelectMany(p => p.Lots.Select(l => l.LocationId))
                .Concat(plan.Select(p => p.Part.LocationId))
                .Where(id => id.HasValue)
                    .Select(id => id!.Value)
                    .Distinct()
                    .ToList();
            var locMap = locIds.Count == 0
                ? new Dictionary<long, WarehouseLocation>()
                : await db.WarehouseLocations
                    .AsNoTracking()
                    .Where(l => locIds.Contains(l.LocationId))
                    .ToDictionaryAsync(l => l.LocationId, ct);

            foreach (var (part, quantity, row, lots) in plan)
            {
                var remaining = quantity;
                var allocations = new JsonArray();
                decimal cost = 0;
                string? firstContainer = null;
                string? firstLocationCode = null;
                string? firstLocationName = null;
                foreach (var lot in lots)
                {
                    var take = Math.Min(remaining, lot.RemainingQuantity);
                    if (take == 0)
                    {
                        break;
                    }

                    lot.RemainingQuantity -= take;
                    lot.Revision++;
                    remaining -= take;
                    cost += take * lot.UnitCost;
                    var loc = lot.LocationId.HasValue ? locMap.GetValueOrDefault(lot.LocationId.Value) : null;
                    firstContainer ??= lot.ContainerName;
                    firstLocationCode ??= loc?.LocationCode;
                    firstLocationName ??= loc?.LocationName;
                    allocations.Add(new JsonObject
                    {
                        ["lotId"] = lot.SparePartLotId,
                        ["quantity"] = (long)take,
                        ["unitCost"] = lot.UnitCost,
                        ["locationId"] = lot.LocationId,
                        ["containerName"] = lot.ContainerName,
                        ["locationCode"] = loc?.LocationCode,
                        ["locationName"] = loc?.LocationName
                    });
                }
                if (remaining > 0)
                {
                    cost += remaining * part.UnitPrice;
                    var loc = part.LocationId.HasValue ? locMap.GetValueOrDefault(part.LocationId.Value) : null;
                    firstLocationCode ??= loc?.LocationCode;
                    firstLocationName ??= loc?.LocationName;
                    allocations.Add(new JsonObject
                    {
                        ["lotId"] = null,
                        ["quantity"] = (long)remaining,
                        ["unitCost"] = part.UnitPrice,
                        ["locationId"] = part.LocationId,
                        ["containerName"] = (string?)null,
                        ["locationCode"] = loc?.LocationCode,
                        ["locationName"] = loc?.LocationName
                    });
                }
                var before = part.StockQuantity;
                part.StockQuantity -= quantity;
                part.UpdatedAt = DateTime.UtcNow;
                row["partName"] = part.PartName;
                row["partCode"] = part.PartCode;
                row["unitCost"] = cost / quantity;
                if (!string.IsNullOrWhiteSpace(firstContainer))
                {
                    row["containerName"] = firstContainer;
                }

                if (!string.IsNullOrWhiteSpace(firstLocationCode))
                {
                    row["locationCode"] = firstLocationCode;
                }

                if (!string.IsNullOrWhiteSpace(firstLocationName))
                {
                    row["locationName"] = firstLocationName;
                }

                row["allocations"] = allocations;
                db.BusinessAuditEntries.Add(new BusinessAuditEntry
                {
                    EntityType = "SparePart",
                    EntityId = part.SparePartId,
                    Action = "OnSiteIssue",
                    BeforeValue = $"stock={before}",
                    AfterValue = $"stock={part.StockQuantity}; quantity={quantity}; dispatch={dispatch.DispatchOrderId}",
                    PerformedBy = actor.UserId!.Value
                });
            }
            var history = DispatchOrderCompletionPolicy.ReadSection(dispatch.OutboundOrder.WorkflowData, "ON_SITE_REPAIR_HISTORY");
            var previousCount = (history?["requests"] as JsonArray)?.Count ?? 0;
            var slipCode = $"XK-LK-DSP-{dispatch.OutboundOrderId}" + (previousCount > 0 ? $"-{previousCount + 1}" : "");
            repair["issuedParts"] = parts.DeepClone();
            repair["stockIssued"] = true;
            repair["issuedAt"] = DateTime.UtcNow;
            repair["issuedByUserId"] = actor.UserId!.Value;
            repair["pickingSlipCode"] = slipCode;

            if (plan.Count > 0)
            {
                var issue = new SparePartIssue
                {
                    SlipCode = slipCode,
                    Status = SparePartIssue.Issued,
                    Source = SparePartIssue.OnSite,
                    DispatchOrderId = dispatch.DispatchOrderId,
                    TechnicianId = JsonInteger(previous?["staffId"]),
                    CreatedByUserId = actor.UserId,
                    IssuedByUserId = actor.UserId,
                    CreatedAt = DateTime.UtcNow,
                    IssuedAt = DateTime.UtcNow
                };
                foreach (var (part, quantity, row, _) in plan)
                {
                    var line = new SparePartIssueItem
                    {
                        SparePartId = part.SparePartId,
                        RequestedQuantity = quantity,
                        IssuedQuantity = quantity
                    };
                    foreach (var allocation in row["allocations"]!.AsArray())
                    {
                        line.Allocations.Add(new SparePartIssueAllocation
                        {
                            SparePartLotId = JsonInteger(allocation?["lotId"]),
                            LocationId = JsonInteger(allocation?["locationId"]),
                            Quantity = (int)JsonInteger(allocation?["quantity"])!.Value,
                            UnitCost = allocation!["unitCost"]!.GetValue<decimal>()
                        });
                    }

                    issue.Items.Add(line);
                }
                db.SparePartIssues.Add(issue);
                repair["sparePartIssueId"] = issue.SparePartIssueId;
            }
        }
        else if (wasIssued)
        {
            // Server-owned issue quantities and lot allocations cannot be replaced by a report.
            repair["issuedParts"] = previous!["issuedParts"]!.DeepClone();
            repair["stockIssued"] = true;
            repair["issuedAt"] = previous["issuedAt"]?.DeepClone();
            repair["pickingSlipCode"] = previous["pickingSlipCode"]?.DeepClone();
            if (previousIssue != null)
            {
                repair["sparePartIssueId"] = previousIssue.SparePartIssueId;
            }

            if (status == "Approved" && previous["status"]?.ToString() != "Approved")
            {
                if (repair["repairResult"]?.ToString() is not ("Repaired" or "Unrepairable"))
                {
                    return BadRequest("Kết quả sửa chữa không hợp lệ.");
                }

                var declared = repair["parts"] as JsonArray ?? new JsonArray();
                var issued = previous["issuedParts"]!.AsArray();
                if (declared.Count != issued.Count || declared.Select(p => JsonInteger(p?["sparePartId"])).Distinct().Count() != declared.Count)
                {
                    return BadRequest("Báo cáo phải đối soát đầy đủ linh kiện đã xuất.");
                }

                var report = new JsonArray();
                var hasSurplus = false;
                foreach (var row in issued)
                {
                    var match = declared.SingleOrDefault(p => JsonInteger(p?["sparePartId"]) == JsonInteger(row?["sparePartId"]));
                    var quantity = JsonInteger(row?["quantity"])!.Value;
                    var used = repair["instrumentReports"] is not JsonArray && repair["repairResult"]?.ToString() == "Unrepairable" ? 0 : JsonInteger(match?["usedQuantity"]);
                    if (match == null || used is null or < 0 || used > quantity)
                    {
                        return BadRequest("Số lượng thực dùng không hợp lệ hoặc vượt số đã xuất.");
                    }

                    var result = match.DeepClone().AsObject();
                    result["issuedQuantity"] = quantity;
                    result["usedQuantity"] = used;
                    result["surplusQuantity"] = quantity - used;
                    result["unitCost"] = row!["unitCost"]?.DeepClone();
                    hasSurplus |= quantity > used;
                    report.Add(result);
                }
                repair["parts"] = report;
                repair["hasSurplusParts"] = hasSurplus;
                repair["sparePartsReturned"] = !hasSurplus;
                if (previousIssue != null)
                {
                    foreach (var line in previousIssue.Items)
                    {
                        var reported = report.Single(p => JsonInteger(p?["sparePartId"]) == line.SparePartId);
                        var remainingUsed = (int)JsonInteger(reported?["usedQuantity"])!.Value;
                        foreach (var allocation in line.Allocations.OrderBy(a => a.RepairMaterialAllocationId))
                        {
                            var used = Math.Min(remainingUsed, allocation.Quantity);
                            allocation.UsedQuantity = used;
                            allocation.Revision++;
                            remainingUsed -= used;
                        }
                    }
                    previousIssue.Status = hasSurplus ? SparePartIssue.Issued : SparePartIssue.Closed;
                    previousIssue.Revision++;
                }
            }
            else if (previous["status"]?.ToString() == "Approved")
            {
                repair["parts"] = previous["parts"]?.DeepClone();
                repair["hasSurplusParts"] = previous["hasSurplusParts"]?.DeepClone();
                repair["repairResult"] = previous["repairResult"]?.DeepClone();
                repair["instrumentReports"] = previous["instrumentReports"]?.DeepClone();
                foreach (var field in new[] { "liquidationLocationId", "liquidationStoredAt", "liquidationStoredByUserId" })
                {
                    repair[field] = previous[field]?.DeepClone();
                }

                var returningSurplus = repair["sparePartsReturned"]?.ToString() == "true" && previous["sparePartsReturned"]?.ToString() != "true";
                if (returningSurplus)
                {
                    var locationId = JsonInteger(repair["returnLocationId"]);
                    var location = await db.WarehouseLocations.SingleOrDefaultAsync(l => l.LocationId == locationId && l.IsActive && l.LocationType == "SPARE_PART", ct);
                    if (location == null)
                    {
                        return BadRequest("Chọn vị trí linh kiện đang hoạt động để hoàn linh kiện thừa.");
                    }

                    foreach (var row in previous["issuedParts"]!.AsArray())
                    {
                        var usage = previous["parts"]!.AsArray().Single(p => JsonInteger(p?["sparePartId"]) == JsonInteger(row?["sparePartId"]));
                        var remaining = (int)JsonInteger(usage?["surplusQuantity"])!.Value;
                        if (remaining == 0)
                        {
                            continue;
                        }

                        var partId = JsonInteger(row?["sparePartId"])!.Value;
                        var part = await db.SpareParts.SingleAsync(p => p.SparePartId == partId, ct);
                        if ((long)part.StockQuantity + remaining > int.MaxValue)
                        {
                            return Conflict("Tồn linh kiện vượt giới hạn.");
                        }

                        var before = part.StockQuantity;
                        part.StockQuantity += remaining;
                        part.UpdatedAt = DateTime.UtcNow;
                        foreach (var allocation in row!["allocations"]!.AsArray().Reverse())
                        {
                            var take = Math.Min(remaining, (int)JsonInteger(allocation?["quantity"])!.Value);
                            if (take == 0)
                            {
                                break;
                            }

                            var lotId = JsonInteger(allocation?["lotId"]);
                            var lot = await db.SparePartLots.SingleOrDefaultAsync(l => l.SparePartLotId == lotId, ct);
                            if (lot != null && lot.LocationId == location.LocationId)
                            {
                                lot.RemainingQuantity += take;
                                lot.Revision++;
                            }
                            else
                            {
                                db.SparePartLots.Add(new SparePartLot
                                {
                                    SparePartId = part.SparePartId,
                                    LocationId = location.LocationId,
                                    ContainerName = lot?.ContainerName ?? $"Hoàn linh kiện DSP-{dispatch.DispatchOrderId}",
                                    ReceivingQuantityEntryId = lot?.ReceivingQuantityEntryId,
                                    UnitCost = allocation!["unitCost"]!.GetValue<decimal>(),
                                    ReceivedQuantity = take,
                                    RemainingQuantity = take,
                                    ReceivedAt = DateTime.UtcNow
                                });
                            }

                            remaining -= take;
                        }
                        db.BusinessAuditEntries.Add(new BusinessAuditEntry
                        {
                            EntityType = "SparePart",
                            EntityId = part.SparePartId,
                            Action = "OnSiteSurplusReturn",
                            BeforeValue = $"stock={before}",
                            AfterValue = $"stock={part.StockQuantity}; location={location.LocationId}; dispatch={dispatch.DispatchOrderId}",
                            PerformedBy = actor.UserId!.Value
                        });
                    }
                    repair["partsReturnedAt"] = DateTime.UtcNow;
                    repair["partsReturnedByUserId"] = actor.UserId!.Value;
                    if (previousIssue != null)
                    {
                        foreach (var allocation in previousIssue.Items.SelectMany(i => i.Allocations))
                        {
                            allocation.ReturnedQuantity = allocation.Quantity - (allocation.UsedQuantity ?? 0);
                            allocation.Revision++;
                        }
                        previousIssue.Status = SparePartIssue.Closed;
                        previousIssue.Revision++;
                    }
                }
                else
                {
                    repair["sparePartsReturned"] = previous["sparePartsReturned"]?.DeepClone();
                }
            }
        }
        else
        {
            repair.Remove("stockIssued");
        }

        if (repair["sparePartIssueId"] != null)
        {
            repair.Remove("issuedParts");
            repair.Remove("parts");
        }
        if (previous != null && status != "Assigned")
        {
            foreach (var field in new[] { "staffId", "staffName", "assignedAt" })
            {
                repair[field] = previous[field]?.DeepClone();
            }
        }

        return null;
    }

    private static bool IsLiquidationLocation(WarehouseLocation location)
    {
        return InstrumentStorageAvailability.IsLiquidationLocation(location);
    }

    private static bool IsAccessoryReturnLocation(WarehouseLocation location)
    {
        if (!location.IsActive)
        {
            return false;
        }

        var type = location.LocationType?.Trim().ToUpperInvariant();
        if (type == "ACCESSORY")
        {
            return true;
        }

        if (type != "INSTRUMENT")
        {
            return false;
        }

        var zone = (location.Zone ?? "").Trim().ToUpperInvariant();
        var description = (location.Description ?? "").Trim().ToUpperInvariant();
        var code = (location.LocationCode ?? "").Trim().ToUpperInvariant();
        var aisle = (location.Aisle ?? "").Trim().ToUpperInvariant();
        if (description.Contains("[CAT:LIQUIDATION]") || zone.Contains("THANH") || zone.Contains("LIQUIDATION")
            || description.Contains("THANH LÝ") || code.StartsWith("TL-") || (string.IsNullOrEmpty(location.Rack) && code.StartsWith("TL")))
        {
            return false;
        }

        return description.Contains("[CAT:ACCESSORY]") || zone.Contains("PHỤ KIỆN") || zone.Contains("PHU KIEN")
                    || zone.Contains("ACCESSORY") || description.Contains("PHỤ KIỆN") || code.StartsWith("PK-")
                    || (string.IsNullOrEmpty(location.Rack) && code.StartsWith("PK")) || aisle.Contains("PHỤ KIỆN");
    }

    private static string? ExtractSection(string? remarks, string tag)
    {
        if (string.IsNullOrEmpty(remarks))
        {
            return null;
        }

        var startTag = $"[{tag}:";
        var startIndex = remarks.IndexOf(startTag, StringComparison.Ordinal);
        if (startIndex < 0)
        {
            return null;
        }

        startIndex += startTag.Length;
        var endIndex = remarks.IndexOf($":{tag}]", startIndex, StringComparison.Ordinal);
        if (endIndex < 0)
        {
            return null;
        }

        return remarks.Substring(startIndex, endIndex - startIndex);
    }

    private static string UpsertSection(string? remarks, string tag, string? content)
    {
        var text = remarks ?? string.Empty;
        var startTag = $"[{tag}:";
        var endTag = $":{tag}]";
        var startIndex = text.IndexOf(startTag, StringComparison.Ordinal);
        if (startIndex >= 0)
        {
            var endIndex = text.IndexOf(endTag, startIndex, StringComparison.Ordinal);
            if (endIndex >= 0)
            {
                text = text.Remove(startIndex, (endIndex + endTag.Length) - startIndex).Trim();
            }
        }
        if (!string.IsNullOrWhiteSpace(content))
        {
            var block = $"{startTag}{content}{endTag}";
            text = string.IsNullOrWhiteSpace(text) ? block : $"{text}\n{block}";
        }
        return text;
    }

    private IQueryable<DispatchOrder> Query()
    {
        return db.DispatchOrders
        .Include(d => d.ReturnReceivingRecord)
        .Include(d => d.OutboundOrder)
            .ThenInclude(o => o.Items)
            .ThenInclude(i => i.Instrument)
            .ThenInclude(i => i.Model)
            .ThenInclude(m => m.Brand);
    }

    private async Task<OrderHandover> OutboundProjectionAsync(
        OutboundOrder order,
        CancellationToken ct,
        Dictionary<long, Accessory>? accessoryLookup = null,
            Dictionary<long, User>? userLookup = null)
    {
        var delivery = OrderHandoverDeliveryInfo.Read(order.WorkflowData);
        var saleStaff = userLookup != null ? userLookup.GetValueOrDefault(order.CreatedBy)
            : await db.Users
                .AsNoTracking()
                .FirstOrDefaultAsync(user => user.UserId == order.CreatedBy, ct);
        var accessoryPlan = GetOutboundOrderByIdQueryHandler.ReadAccessories(order.WorkflowData);
        var accessoryIds = accessoryPlan.Select(item => item.AccessoryId).Distinct().ToList();
        var accessories = accessoryLookup ?? await db.Accessories
            .AsNoTracking()
            .Where(item => accessoryIds.Contains(item.AccessoryId))
                .ToDictionaryAsync(item => item.AccessoryId, ct);
        return new OrderHandover
        {
            OrderHandoverId = order.OutboundOrderId,
            HandoverCode = order.OrderCode,
            SaleStaffId = order.CreatedBy,
            SaleStaff = saleStaff!,
            CustomerName = delivery?.RecipientName ?? string.Empty,
            CustomerPhone = delivery?.RecipientPhone,
            DeliveryAddress = delivery?.RecipientAddress,
            SalesChannel = order.SalesChannel,
            ExpectedDeliveryDate = OutboundDeliverySchedule.Read(order),
            Status = order.Status,
            Notes = delivery?.DeliveryNotes,
            OutboundOrderId = order.OutboundOrderId,
            OutboundOrder = order,
            CreatedAt = order.CreatedAt,
            UpdatedAt = order.UpdatedAt,
            Items = accessoryPlan
                .Select(item => new OrderHandoverItem
            {
                OrderHandoverItemId = item.AccessoryId,
                OrderHandoverId = order.OutboundOrderId,
                AccessoryId = item.AccessoryId,
                Accessory = accessories.GetValueOrDefault(item.AccessoryId),
                Quantity = item.Quantity,
                SalePrice = item.SalePrice,
                Notes = item.Notes
            })
                .ToList()
        };
    }

    private static int DispatchAccessoryQuantity(OrderHandoverItem item)
    {
        var match = System.Text.RegularExpressions.Regex.Match(
            item.Notes ?? string.Empty,
            @"^\[OUTBOUND_PICKING:status=(?:pass|missing);available=(\d+)\]",
            System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        return match.Success && int.TryParse(match.Groups[1].Value, out var available)
            ? Math.Min(item.Quantity, Math.Max(0, available))
            : item.Quantity;
    }

    private static int ReturnedAccessoryQuantity(OrderHandoverItem item)
    {
        if (item.Notes?.Contains("[CUSTOMER_RETURN_RESTOCKED]", StringComparison.Ordinal) == true)
        {
            return DispatchAccessoryQuantity(item);
        }

        var match = System.Text.RegularExpressions.Regex.Match(item.Notes ?? "", @"\[CUSTOMER_RETURN_QUANTITY:(\d+)\]");
        return match.Success && int.TryParse(match.Groups[1].Value, out var quantity) ? quantity : 0;
    }

    private bool CanViewTechnicalReports => !new[] { "SALE_STAFF", "SALE" }.Any(caller.Roles.Contains);

    private string? AfterSalesSectionForViewer(string? remarks, string section)
    {
        var value = ExtractSection(remarks, section);
        if (CanViewTechnicalReports || value == null)
        {
            return value;
        }

        JsonObject? source;
        try
        {
            source = JsonNode.Parse(value) as JsonObject;
        }
        catch (System.Text.Json.JsonException) { return null; }
        if (source == null)
        {
            return null;
        }

        var visible = section == "ON_SITE_REPAIR"
                    ? new[] { "status", "issueDescription", "instrumentIds", "requestedAt", "staffId", "staffName", "assignedAt", "deadline", "repairResult", "approvedAt", "hasSurplusParts", "sparePartsReturned", "liquidationStoredAt" }
                    : new[] { "status", "reason", "instrumentIds", "accessoryItems", "arrivedAt", "arrivedBy", "storedAt" };
        var summary = new JsonObject();
        foreach (var key in visible)
        {
            if (source.TryGetPropertyValue(key, out var node))
            {
                summary[key] = node?.DeepClone();
            }
        }

        if (section == "DIRECT_RETURN" && source["receivedAccessories"] is JsonArray received)
        {
            summary["receivedAccessories"] = new JsonArray(received
                .Select(item => (JsonNode?)new JsonObject
            {
                ["orderHandoverItemId"] = item?["orderHandoverItemId"]?.DeepClone(),
                ["quantity"] = item?["quantity"]?.DeepClone()
            })
                .ToArray());
        }

        return summary.ToJsonString();
    }

    private static JsonArray? OnSiteRepairHistory(DispatchOrder dispatch, IEnumerable<SparePartIssue>? issues)
    {
        var history = DispatchOrderCompletionPolicy.ReadSection(dispatch.OutboundOrder.WorkflowData, "ON_SITE_REPAIR_HISTORY")?["requests"] as JsonArray;
        if (history == null)
        {
            return null;
        }

        foreach (var repair in history.OfType<JsonObject>())
        {
            OnSiteSparePartIssues.WithParts(repair, issues);
        }

        return history;
    }

    private object View(
        DispatchOrder d,
        OrderHandover? handover = null,
        Dictionary<long, decimal>? repairCosts = null,
        IEnumerable<WarrantyRepairTicket>? warrantyTickets = null,
            IEnumerable<SparePartIssue>? onSiteIssues = null)
    {
        return new
        {
            d.DispatchOrderId,
            DispatchCode = $"DSP-{d.OutboundOrderId:D6}",
            d.OutboundOrderId,
            d.OutboundOrder.OrderCode,
            OutboundStatus = d.OutboundOrder.Status,
            d.Status,
            d.PaymentStatus,
            PaymentConfirmed = d.PaymentStatus != "Unpaid" || ExtractSection(d.OutboundOrder.WorkflowData, "PAYMENT_CONFIRMED") == "true",
            d.DepositAmount,
            d.Revision,
            d.CreatedAt,
            d.UpdatedAt,
            d.DispatchedAt,
            d.DeliveredAt,
            d.ReturnedAt,
            d.ReturnReceivingRecordId,
            ReturnReceivingCode = d.ReturnReceivingRecord?.ReceivingCode,
            DeliveryInfo = ExtractSection(d.OutboundOrder.WorkflowData, "DELIVERY_INFO"),
            CustomerReceivedAt = DispatchOrderCompletionPolicy.CustomerReceivedAt(d.OutboundOrder.WorkflowData),
            AutoCompleteAt = DispatchOrderCompletionPolicy.Deadline(d.OutboundOrder.WorkflowData),
            ReturnDeadlineAt = DispatchOrderCompletionPolicy.Deadline(d.OutboundOrder.WorkflowData),
            HandoverInfo = handover == null ? null : new
            {
                handover.OrderHandoverId,
                handover.HandoverCode,
                handover.CustomerName,
                handover.CustomerPhone,
                handover.DeliveryAddress,
                handover.ExpectedDeliveryDate,
                handover.Notes,
                SaleStaffId = handover.SaleStaffId,
                SaleStaffName = handover.SaleStaff != null ? (handover.SaleStaff.FullName ?? handover.SaleStaff.Username) : null
            },
            OnSiteRepair = OnSiteSparePartIssues.WithParts(
            DispatchOrderCompletionPolicy.ReadSection(d.OutboundOrder.WorkflowData, "ON_SITE_REPAIR"), onSiteIssues)?.ToJsonString(),
            OnSiteRepairHistory = OnSiteRepairHistory(d, onSiteIssues),
            WarrantyRequests = warrantyTickets?.Select(WarrantyView).ToList() ?? [],
            DirectReturn = ExtractSection(d.OutboundOrder.WorkflowData, "DIRECT_RETURN"),
            Accessories = handover?.Items
            .Where(i => i.AccessoryId.HasValue
                && (i.Notes == null || !i.Notes.Contains("[REMOVED_FROM_HANDOVER]")))
            .Select(i => new
            {
                i.OrderHandoverItemId,
                i.AccessoryId,
                AccessoryCode = i.Accessory != null ? i.Accessory.AccessoryCode : $"PK-{i.AccessoryId}",
                AccessoryName = i.Accessory != null ? i.Accessory.AccessoryName : "Phụ kiện",
                Unit = i.Accessory != null ? i.Accessory.Unit : "Cái",
                Notes = i.Notes,
                ReturnedToStock = i.Notes?.Contains("[CUSTOMER_RETURN_RESTOCKED]", StringComparison.Ordinal) == true
                    || i.Notes?.Contains("[RESTOCKED]", StringComparison.Ordinal) == true,
                Quantity = DispatchAccessoryQuantity(i),
                ReturnedQuantity = ReturnedAccessoryQuantity(i),
                RemainingReturnQuantity = Math.Max(0, DispatchAccessoryQuantity(i) - ReturnedAccessoryQuantity(i))
            })
            .Where(i => i.Quantity > 0),
            // Include legacy finalized rows whose picking/repair transaction caused
            // WasIssued to remain false. New finalizations persist WasIssued correctly,
            // while this keeps already-created dispatch orders complete and traceable.
            Items = d.OutboundOrder.Items
                .Where(i => !i.ReplacedByItemId.HasValue
                && (i.Notes == null || !i.Notes.Contains("[REMOVED_FROM_HANDOVER]"))
                && (i.WasIssued || i.Status == "pass"))
                    .Select(i => new
                {
                    i.OutboundOrderItemId,
                    i.InstrumentId,
                    i.Instrument.SerialNumber,
                    BrandName = i.Instrument.Model.Brand.BrandName,
                    ModelName = i.Instrument.Model.ModelName,
                    Condition = i.IssuedCondition ?? i.Instrument.Condition,
                    CurrentCondition = i.Instrument.Condition,
                    InstrumentStatus = i.Instrument.Status,
                    i.SalePrice,
                    i.FromLocationId,
                    i.Instrument.WarrantyExpirationDate,
                    PurchasePrice = i.Instrument.PurchasePrice,
                    PriorRepairCost = repairCosts != null && repairCosts.TryGetValue(i.InstrumentId, out var cost) ? cost : 0m,
                    ReturnedToWarehouse = i.Notes?.Contains("[CUSTOMER_RETURN_RECEIVED]", StringComparison.Ordinal) == true,
                    RefundConfirmed = d.PaymentStatus == "Refunded" || ItemRefund(d, i.InstrumentId) != null,
                    ItemRefundConfirmation = ItemRefund(d, i.InstrumentId),
                    CanReturn = InventoryLifecycle.NormalizeCondition(i.IssuedCondition ?? i.Instrument.Condition) != "Unrepairable"
                    && i.Notes?.Contains("[CUSTOMER_RETURN_RECEIVED]", StringComparison.Ordinal) != true
                })
        };
    }

    public async Task<DispatchResult> GetAll(CancellationToken ct)
    {
        var query = Query().AsNoTracking();
        if (caller.Roles.Contains("SALE_STAFF") || caller.Roles.Contains("SALE"))
        {
            if (actor.UserId is not long userId)
            {
                return Forbid();
            }

            query = query.Where(d => d.OutboundOrder.CreatedBy == userId);
        }
        var dispatches = await query.OrderByDescending(d => d.CreatedAt).ToListAsync(ct);

        var instrumentIds = dispatches
            .SelectMany(d => d.OutboundOrder.Items)
            .Select(i => i.InstrumentId)
            .Distinct()
            .ToList();
        var repairCostMap = instrumentIds.ToDictionary(id => id, _ => 0m);
        if (instrumentIds.Count > 0)
        {
            // Calculate all costs in two grouped queries. The previous loop ran
            // two SQL queries per instrument and made the list increasingly slow.
            var materialCosts = await db.RepairMaterialAllocations
                .AsNoTracking()
                .Where(a => instrumentIds.Contains(a.RepairPart.RepairDetail.RepairOrder.InstrumentId))
                .GroupBy(a => a.RepairPart.RepairDetail.RepairOrder.InstrumentId)
                .Select(group => new { InstrumentId = group.Key, Cost = group.Sum(a => (a.UsedQuantity ?? 0) * a.UnitCost) })
                .ToListAsync(ct);
            var legacyCosts = await db.RepairParts
                .AsNoTracking()
                .Where(p => instrumentIds.Contains(p.RepairDetail.RepairOrder.InstrumentId)
                    && p.RepairDetail.RepairOrder.Status == "COMPLETED"
                    && !db.RepairMaterialAllocations.Any(a => a.RepairPartId == p.RepairPartId))
                .GroupBy(p => p.RepairDetail.RepairOrder.InstrumentId)
                .Select(group => new { InstrumentId = group.Key, Cost = group.Sum(p => p.TotalCost) })
                .ToListAsync(ct);
            foreach (var cost in materialCosts)
            {
                repairCostMap[cost.InstrumentId] += cost.Cost;
            }

            foreach (var cost in legacyCosts)
            {
                repairCostMap[cost.InstrumentId] += cost.Cost;
            }
        }

        // OrderHandovers/OrderHandoverItems are no longer physical tables.
        // Dispatch and after-sales data are read from OutboundOrders,
        // OutboundOrderItems and the workflow sections stored on OutboundOrders.
        var accessoryIds = dispatches
            .SelectMany(d => GetOutboundOrderByIdQueryHandler.ReadAccessories(d.OutboundOrder.WorkflowData))
            .Select(item => item.AccessoryId)
                .Distinct()
                .ToList();
        var accessories = await db.Accessories
            .AsNoTracking()
            .Where(item => accessoryIds.Contains(item.AccessoryId))
            .ToDictionaryAsync(item => item.AccessoryId, ct);
        var outboundIds = dispatches.Select(d => d.OutboundOrderId).ToList();
        var tickets = (await WarrantyTickets()
            .Where(t => outboundIds.Contains(t.OutboundOrderItem.OutboundOrderId))
            .OrderBy(t => t.RequestedAt)
                .ToListAsync(ct)).ToLookup(t => t.OutboundOrderItem.OutboundOrderId);
        var dispatchIds = dispatches.Select(d => d.DispatchOrderId).ToList();
        var onSiteIssues = (await OnSiteSparePartIssues
            .Query(db)
            .AsNoTracking()
            .Where(i => i.DispatchOrderId.HasValue && dispatchIds.Contains(i.DispatchOrderId.Value))
            .ToListAsync(ct)).ToLookup(i => i.DispatchOrderId);
        var userIds = dispatches.Select(d => d.OutboundOrder.CreatedBy).Distinct().ToList();
        var users = await db.Users
            .AsNoTracking()
            .Where(user => userIds.Contains(user.UserId))
            .ToDictionaryAsync(user => user.UserId, ct);
        var result = new List<object>(dispatches.Count);
        foreach (var dispatch in dispatches)
        {
            var handover = await OutboundProjectionAsync(dispatch.OutboundOrder, ct, accessories, users);
            result.Add(View(
                dispatch,
                handover,
                repairCostMap,
                tickets[dispatch.OutboundOrderId],
                onSiteIssues[dispatch.DispatchOrderId]));
        }
        return Ok(result);
    }

    public async Task<DispatchResult> Update(long id, UpdateDispatchOrderDto input, CancellationToken ct)
    {
        if (input.ReceiveIntoLiquidation)
        {
            return Conflict("Sales xác nhận hàng về kho, sau đó Owner phân công tại Nhập lại hàng hoàn.");
        }

        if (input.PaymentStatus != null || input.DepositAmount != null)
        {
            return BadRequest("Thanh toán không thuộc phạm vi xử lý đơn xuất hàng.");
        }

        if (input.IssueOnSiteParts && input.OnSiteRepair == null)
        {
            return BadRequest("Thiếu thông tin phiếu xuất linh kiện mang theo.");
        }

        if (actor.UserId is null)
        {
            return Unauthorized();
        }

        DispatchResult? failure = null;
        DispatchOrder? dispatch = null;
        await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            await using var transaction = await db.Database.BeginTransactionAsync(ct);
            db.ChangeTracker.Clear();
            failure = null;
            dispatch = await Query().SingleOrDefaultAsync(d => d.DispatchOrderId == id, ct);
            if (dispatch is null)
            {
                failure = NotFound();
                return;
            }
            if (dispatch.Revision != input.Revision)
            {
                failure = Conflict("Đơn đã thay đổi. Vui lòng tải lại trước khi cập nhật.");
                return;
            }
            var nextStatus = input.ReceiveIntoLiquidation ? "Returned" : input.Status ?? dispatch.Status;
            var nextPayment = input.PaymentStatus ?? dispatch.PaymentStatus;
            var directReturnUpdate = input.DirectReturn;
            var onSiteRepairUpdate = input.OnSiteRepair;
            var storedReturn = DispatchOrderCompletionPolicy.ReadSection(dispatch.OutboundOrder.WorkflowData, "DIRECT_RETURN");
            if (input.CancelReturn)
            {
                if (!new[] { "BUSINESS_OWNER", "ADMIN", "MANAGER", "WAREHOUSE_MANAGER", "SALE_STAFF", "SALE" }.Any(caller.Roles.Contains))
                {
                    failure = Forbid();
                    return;
                }
                if (input.ReceiveIntoLiquidation || input.ReceiveReturnAccessoriesOnly || input.AccessoryReturns != null || input.Status != null || input.DirectReturn != null
                    || input.PaymentStatus != null || input.DepositAmount.HasValue || input.DeliveryInfo != null || input.OnSiteRepair != null)
                {
                    failure = BadRequest("Hủy yêu cầu hoàn phải được thực hiện riêng.");
                    return;
                }
                var cancelItemIds = dispatch.OutboundOrder.Items
                    .Where(i => storedReturn?["instrumentIds"] is not JsonArray selectedIds
                    || selectedIds.Any(n => JsonInteger(n) == i.InstrumentId))
                        .Select(i => i.OutboundOrderItemId)
                        .ToList();
                if (dispatch.Status != "Returning" || storedReturn?["status"]?.ToString() != "ReturnRequested"
                    || storedReturn?["arrivedAt"] != null || storedReturn?["receivedAt"] != null
                    || dispatch.ReturnReceivingRecordId.HasValue || dispatch.PaymentStatus == "Refunded"
                    || await db.CustomerReturns.AnyAsync(r => cancelItemIds.Contains(r.OutboundOrderItemId), ct))
                {
                    failure = Conflict("Chỉ được hủy yêu cầu hoàn khi hàng chưa được nhận về kho.");
                    return;
                }
                nextStatus = storedReturn!["previousDispatchStatus"]?.ToString() is "Delivered" ? "Delivered"
                    : storedReturn["previousDispatchStatus"]?.ToString() is "Delivering" ? "Delivering"
                    : dispatch.DeliveredAt.HasValue ? "Delivered" : "Delivering";
                storedReturn["status"] = "Cancelled";
                storedReturn["cancelledAt"] = DateTime.UtcNow;
                storedReturn["cancelledByUserId"] = actor.UserId.Value;
                storedReturn["cancelledBy"] = await db.Users
                    .Where(u => u.UserId == actor.UserId)
                    .Select(u => u.FullName)
                    .FirstOrDefaultAsync(ct);
                directReturnUpdate = storedReturn.ToJsonString();
            }
            if (nextStatus != dispatch.Status && !((dispatch.Status == "PendingDispatch" && nextStatus == "Delivering")
                || (dispatch.Status == "Delivering" && nextStatus is "Delivered" or "Returning" or "Returned")
                || (dispatch.Status == "Delivered" && nextStatus == "Returning")
                || (dispatch.Status == "Returned" && nextStatus == "Returning" && storedReturn?["status"]?.ToString() == "Completed"
                    && storedReturn?["isPartial"]?.ToString() == "true")
                || (nextStatus == "Delivered" && DispatchOrderCompletionPolicy.CanCompletePartialReturn(dispatch))
                || (dispatch.Status == "Returning" && nextStatus is "Returned")
                || (input.CancelReturn && dispatch.Status == "Returning" && nextStatus is "Delivering" or "Delivered")))
            {
                failure = Conflict("Trạng thái đơn giao hàng không được chuyển theo thứ tự yêu cầu.");
                return;
            }

            var existingDirectReturn = ExtractSection(dispatch.OutboundOrder.WorkflowData, "DIRECT_RETURN");
            var requestedReturn = input.DirectReturn == null ? null
                : DispatchOrderCompletionPolicy.ReadSection($"[DIRECT_RETURN:{input.DirectReturn}:DIRECT_RETURN]", "DIRECT_RETURN");
            var existingReturn = DispatchOrderCompletionPolicy.ReadSection(dispatch.OutboundOrder.WorkflowData, "DIRECT_RETURN");
            if (!input.CancelReturn && requestedReturn?["status"]?.ToString() == "Cancelled")
            {
                failure = BadRequest("Vui lòng dùng thao tác hủy yêu cầu hoàn.");
                return;
            }
            var startsReturn = (nextStatus == "Returning" && dispatch.Status != "Returning")
                || (nextStatus == "Returned" && dispatch.Status == "Delivering")
                || (requestedReturn?["status"]?.ToString() == "ReturnRequested"
                    && existingReturn?["status"]?.ToString() != "ReturnRequested");
            if (startsReturn && !DispatchOrderCompletionPolicy.CanRequestReturn(dispatch.OutboundOrder.WorkflowData, DateTime.UtcNow))
            {
                failure = Conflict("Chỉ được yêu cầu hoàn trong vòng 7 ngày kể từ khi xác nhận khách nhận hàng.");
                return;
            }
            if (startsReturn && requestedReturn != null)
            {
                var shipped = dispatch.OutboundOrder.Items
                    .Where(i => !i.ReplacedByItemId.HasValue
                    && i.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true
                    && (i.WasIssued || i.Status == "pass"))
                        .ToList();
                var eligible = shipped
                    .Where(i => InventoryLifecycle.NormalizeCondition(i.IssuedCondition ?? i.Instrument.Condition) != "Unrepairable"
                    && i.Notes?.Contains("[CUSTOMER_RETURN_RECEIVED]", StringComparison.Ordinal) != true)
                        .ToList();
                if (requestedReturn.ContainsKey("instrumentIds") && requestedReturn["instrumentIds"] is not JsonArray)
                {
                    failure = BadRequest("Danh sách đàn nhận hoàn không hợp lệ.");
                    return;
                }
                var selected = requestedReturn["instrumentIds"] is JsonArray requestedIds
                    ? requestedIds.Select(n => JsonInteger(n)).ToList() : eligible.Select(i => (long?)i.InstrumentId).ToList();
                if (selected.Count == 0 || selected.Any(id => id == null || !eligible.Any(i => i.InstrumentId == id))
                    || selected.Distinct().Count() != selected.Count)
                {
                    failure = BadRequest("Chọn từ 1 đến tất cả đàn đủ điều kiện hoàn trong đơn, không chọn trùng serial.");
                    return;
                }
                requestedReturn["instrumentIds"] = new JsonArray(selected.Select(id => (JsonNode?)JsonValue.Create(id!.Value)).ToArray());
                requestedReturn["isPartial"] = selected.Count < shipped.Count;
                if (requestedReturn["isPartial"]!.GetValue<bool>())
                {
                    requestedReturn["refund"] = false;
                }
                // Only return accessories explicitly attached to one of the selected
                // pianos. Legacy/unlinked accessory rows must never be inferred from
                // the number of returned pianos.
                var accessoryPlan = new JsonArray();
                JsonArray accessoryRows;
                try
                {
                    accessoryRows = JsonNode.Parse(ExtractSection(dispatch.OutboundOrder.WorkflowData, "ACCESSORY_ITEMS") ?? "[]") as JsonArray ?? [];
                }
                catch (System.Text.Json.JsonException) { accessoryRows = []; }
                var selectedInstrumentIds = selected.Where(id => id.HasValue).Select(id => id!.Value).ToHashSet();
                var attachedAccessoryQuantities = new Dictionary<long, int>();
                foreach (var row in accessoryRows.OfType<JsonObject>())
                {
                    var accessoryId = JsonInteger(row["accessoryId"]);
                    var soldQuantity = JsonInteger(row["quantity"]) ?? 0;
                    var notes = row["notes"]?.ToString() ?? string.Empty;
                    var link = System.Text.RegularExpressions.Regex.Match(
                        notes,
                        @"\[ATTACHED_TO_INSTRUMENT:(\d+)\]",
                            System.Text.RegularExpressions.RegexOptions.IgnoreCase);
                    if (!accessoryId.HasValue || soldQuantity <= 0 || !link.Success
                        || !long.TryParse(link.Groups[1].Value, out var attachedInstrumentId)
                        || !selectedInstrumentIds.Contains(attachedInstrumentId))
                    {
                        continue;
                    }

                    attachedAccessoryQuantities[accessoryId.Value] = attachedAccessoryQuantities.GetValueOrDefault(accessoryId.Value)
                                            + checked((int)soldQuantity);
                }
                foreach (var (accessoryId, quantity) in attachedAccessoryQuantities)
                {
                    accessoryPlan.Add(new JsonObject
                    {
                        ["orderHandoverItemId"] = accessoryId,
                        ["accessoryId"] = accessoryId,
                        ["quantity"] = quantity
                    });
                }
                requestedReturn["accessoryItems"] = accessoryPlan;
                requestedReturn["previousDispatchStatus"] = dispatch.Status == "Returned"
                    ? existingReturn?["previousDispatchStatus"]?.ToString() ?? "Delivering" : dispatch.Status;
                if (existingReturn?["status"]?.ToString() is "Cancelled" or "Completed")
                {
                    var history = existingReturn["history"]?.DeepClone() as JsonArray ?? new JsonArray();
                    var previous = existingReturn.DeepClone().AsObject();
                    previous["receivingRecordId"] = dispatch.ReturnReceivingRecordId;
                    previous.Remove("history");
                    history.Add(previous);
                    requestedReturn["history"] = history;
                }
                if (dispatch.Status == "Returned")
                {
                    dispatch.ReturnReceivingRecordId = null;
                    dispatch.ReturnReceivingRecord = null;
                }
                directReturnUpdate = requestedReturn.ToJsonString();
            }
            else if (input.DirectReturn != null && existingReturn?["instrumentIds"] is JsonArray originalReturnIds)
            {
                if (requestedReturn?["instrumentIds"] is JsonArray changedIds
                    && !originalReturnIds
                        .Select(n => n!.ToString())
                        .Order()
                        .SequenceEqual(changedIds.Select(n => n!.ToString()).Order()))
                {
                    failure = Conflict("Không được đổi danh sách đàn sau khi đã yêu cầu hoàn.");
                    return;
                }
                requestedReturn!["instrumentIds"] = originalReturnIds.DeepClone();
                requestedReturn["accessoryItems"] = existingReturn["accessoryItems"]?.DeepClone();
                requestedReturn["isPartial"] = existingReturn["isPartial"]?.DeepClone();
                directReturnUpdate = requestedReturn.ToJsonString();
            }
            var selectedReturnIds = (startsReturn ? requestedReturn : existingReturn)?["instrumentIds"] as JsonArray;
            bool SelectedForReturn(long instrumentId) => selectedReturnIds == null || selectedReturnIds.Any(n => JsonInteger(n) == instrumentId);
            if (input.ReceiveReturnAccessoriesOnly)
            {
                if (!new[] { "BUSINESS_OWNER", "ADMIN", "MANAGER", "WAREHOUSE_MANAGER", "SALE_STAFF", "SALE", "WAREHOUSE_STAFF", "STAFF" }.Any(caller.Roles.Contains))
                {
                    failure = Forbid();
                    return;
                }
                if (input.ReceiveIntoLiquidation || dispatch.Status != "Returned" || !dispatch.ReturnReceivingRecordId.HasValue
                    || existingReturn?["status"]?.ToString() != "Completed"
                    || input.Status != null || input.PaymentStatus != null || input.DepositAmount.HasValue
                    || input.DeliveryInfo != null || input.OnSiteRepair != null || input.DirectReturn != null)
                {
                    failure = Conflict("Chỉ nhập bổ sung phụ kiện cho đơn đã hoàn tất nhận hàng về kho.");
                    return;
                }
            }
            else if (input.AccessoryReturns != null && !input.ReceiveIntoLiquidation)
            {
                failure = BadRequest("Chọn vị trí phụ kiện trong thao tác xác nhận nhận hàng hoàn.");
                return;
            }

            var order = dispatch.OutboundOrder;
            var accessoryReturns = new List<(OrderHandoverItem Item, WarehouseLocation Location)>();
            if (input.ReceiveIntoLiquidation || input.ReceiveReturnAccessoriesOnly)
            {
                var handover = await OutboundProjectionAsync(order, ct);
                var plannedAccessories = existingReturn?["accessoryItems"] as JsonArray;
                var alreadyReceivedAccessories = existingReturn?["receivedAccessories"] as JsonArray;
                var pendingAccessories = handover.Items
                    .Where(i => i.AccessoryId.HasValue
                    && i.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true
                    && i.Notes?.Contains("[RESTOCKED]", StringComparison.Ordinal) != true
                    && i.Notes?.Contains("[CUSTOMER_RETURN_RESTOCKED]", StringComparison.Ordinal) != true
                    && DispatchAccessoryQuantity(i) > ReturnedAccessoryQuantity(i)
                    && (plannedAccessories == null || plannedAccessories.Any(n => JsonInteger(n?["orderHandoverItemId"]) == i.OrderHandoverItemId))
                    && (plannedAccessories == null || alreadyReceivedAccessories?.Any(n => JsonInteger(n?["orderHandoverItemId"]) == i.OrderHandoverItemId) != true))
                        .ToList();
                int PlannedQuantity(OrderHandoverItem item) => plannedAccessories == null ? DispatchAccessoryQuantity(item)
                    : (int)(JsonInteger(plannedAccessories.Single(n => JsonInteger(n?["orderHandoverItemId"]) == item.OrderHandoverItemId)?["quantity"]) ?? 0);
                var selections = input.AccessoryReturns ?? [];
                if (selections.Count != pendingAccessories.Count
                    || selections.Select(s => s.OrderHandoverItemId).Distinct().Count() != selections.Count
                    || selections.Any(s => !pendingAccessories.Any(i => i.OrderHandoverItemId == s.OrderHandoverItemId)))
                {
                    failure = BadRequest("Vui lòng chọn vị trí cất cho đầy đủ phụ kiện đã xuất trong đơn.");
                    return;
                }
                if (input.ReceiveReturnAccessoriesOnly && pendingAccessories.Count == 0)
                {
                    failure = Conflict("Phụ kiện của đơn đã được nhập lại kho hoặc không có phụ kiện cần nhập.");
                    return;
                }
                var locationIds = selections.Select(s => s.LocationId).Distinct().ToList();
                var accessoryLocationCandidates = await db.WarehouseLocations
                    .Where(l => locationIds.Contains(l.LocationId)
                    && l.IsActive)
                        .ToListAsync(ct);
                var accessoryLocations = accessoryLocationCandidates
                    .Where(IsAccessoryReturnLocation)
                    .ToDictionary(l => l.LocationId);
                foreach (var item in pendingAccessories)
                {
                    var selection = selections.Single(s => s.OrderHandoverItemId == item.OrderHandoverItemId);
                    if (!accessoryLocations.TryGetValue(selection.LocationId, out var location) || item.Accessory == null)
                    {
                        failure = BadRequest("Vị trí cất phụ kiện phải là vị trí phụ kiện đang hoạt động.");
                        return;
                    }
                    if (PlannedQuantity(item) <= 0 || PlannedQuantity(item) > DispatchAccessoryQuantity(item) - ReturnedAccessoryQuantity(item))
                    {
                        failure = Conflict("Số lượng phụ kiện nhận hoàn không còn khớp yêu cầu.");
                        return;
                    }
                    accessoryReturns.Add((item, location));
                }
                foreach (var group in accessoryReturns.GroupBy(r => r.Item.AccessoryId))
                {
                    if (group.Select(r => r.Location.LocationId).Distinct().Count() != 1)
                    {
                        failure = BadRequest("Các dòng cùng một phụ kiện cần chọn cùng vị trí cất.");
                        return;
                    }
                    if ((long)group.First().Item.Accessory!.StockQuantity + group.Sum(r => (long)PlannedQuantity(r.Item)) > int.MaxValue)
                    {
                        failure = BadRequest("Số lượng phụ kiện vượt giới hạn lưu trữ.");
                        return;
                    }
                }
            }
            if (input.ReceiveIntoLiquidation)
            {
                if (!new[] { "BUSINESS_OWNER", "ADMIN", "MANAGER", "WAREHOUSE_MANAGER", "SALE_STAFF", "SALE", "WAREHOUSE_STAFF", "STAFF" }.Any(caller.Roles.Contains))
                {
                    failure = Forbid();
                    return;
                }
                if (dispatch.Status is not ("Returning" or "Returned") || (input.Status != null && input.Status != "Returned"))
                {
                    failure = Conflict("Chỉ nhận vào khu thanh lý khi đơn đang chuyển hoàn về kho.");
                    return;
                }

                JsonObject? returnData;
                try
                {
                    returnData = JsonNode.Parse(existingDirectReturn ?? "null") as JsonObject;
                }
                catch (System.Text.Json.JsonException) { failure = BadRequest("Thông tin yêu cầu hoàn hàng không hợp lệ."); return; }
                if (returnData?["status"]?.ToString() is not ("ReturnRequested" or "ArrivedAtWarehouse"))
                {
                    failure = Conflict("Đơn không còn ở bước xác nhận hàng hoàn về kho.");
                    return;
                }
                if (dispatch.Status == "Returned" && returnData!["status"]?.ToString() != "ArrivedAtWarehouse")
                {
                    failure = Conflict("Đơn hoàn đã hoàn tất nhận kho.");
                    return;
                }

                var newItems = dispatch.OutboundOrder.Items
                    .Where(i => !i.ReplacedByItemId.HasValue
                    && (i.Notes == null || !i.Notes.Contains("[REMOVED_FROM_HANDOVER]"))
                    && (i.WasIssued || i.Status == "pass") && SelectedForReturn(i.InstrumentId) && InventoryLifecycle.NormalizeCondition(i.IssuedCondition ?? i.Instrument.Condition) == "New")
                        .ToList();
                var hasDisposalItems = dispatch.OutboundOrder.Items.Any(i => !i.ReplacedByItemId.HasValue
                    && (i.Notes == null || !i.Notes.Contains("[REMOVED_FROM_HANDOVER]"))
                    && (i.WasIssued || i.Status == "pass") && SelectedForReturn(i.InstrumentId) && InventoryLifecycle.NormalizeCondition(i.IssuedCondition ?? i.Instrument.Condition) is not ("New" or "Unrepairable"));
                var location = await db.WarehouseLocations
                    .AsNoTracking()
                    .SingleOrDefaultAsync(l => l.LocationId == input.ReturnLocationId, ct);
                if (hasDisposalItems && (location == null || !IsLiquidationLocation(location)))
                {
                    failure = BadRequest("Vui lòng chọn vị trí nhạc cụ đang hoạt động trong khu vực đàn thanh lý.");
                    return;
                }
                if (newItems.Count > 0)
                {
                    var inspectionLocation = await db.WarehouseLocations
                        .AsNoTracking()
                        .SingleOrDefaultAsync(l => l.LocationId == input.InspectionLocationId, ct);
                    if (inspectionLocation == null || !inspectionLocation.IsActive || inspectionLocation.LocationType != "INSTRUMENT" || IsLiquidationLocation(inspectionLocation))
                    {
                        failure = BadRequest("Chọn vị trí nhạc cụ ngoài khu thanh lý để chờ kiểm tra đàn mới nhận hoàn.");
                        return;
                    }
                    var technician = await db.Users
                        .Include(u => u.Role)
                        .SingleOrDefaultAsync(u => u.UserId == input.ReturnInspectionTechnicianId, ct);
                    if (technician == null || !technician.IsActive || technician.Role.RoleCode is not ("REPAIR_TECHNICIAN" or "TECHNICIAN"))
                    {
                        failure = BadRequest("Chọn kỹ thuật viên đang hoạt động để kiểm tra đàn mới nhận hoàn.");
                        return;
                    }
                    returnData!["inspectionItemIds"] = new JsonArray(newItems.Select(i => (JsonNode?)JsonValue.Create(i.InstrumentId)).ToArray());
                    returnData["technicianId"] = technician.UserId;
                    returnData["technicianName"] = technician.FullName;
                    returnData["assignedAt"] = DateTime.UtcNow;
                    returnData["inspectionLocationId"] = inspectionLocation.LocationId;
                }

                var receivedAt = DateTime.UtcNow;
                var receiverName = await db.Users
                    .Where(u => u.UserId == actor.UserId)
                    .Select(u => u.FullName)
                        .FirstOrDefaultAsync(ct);
                returnData!["status"] = newItems.Count > 0 ? "InspectionAssigned" : "Completed";
                returnData["arrivedAt"] ??= JsonValue.Create(receivedAt);
                returnData["arrivedBy"] ??= JsonValue.Create(receiverName);
                returnData["arrivedByUserId"] ??= JsonValue.Create(actor.UserId.Value);
                returnData["receivedIntoLiquidation"] = newItems.Count == 0;
                returnData["isProductMatched"] = true;
                returnData["isRepairable"] = false;
                returnData["returnLocationId"] = location?.LocationId;
                returnData["returnLocationName"] = location == null ? null : string.Join(" / ", new[] { location.Zone, location.Aisle, location.Rack, location.LocationCode }.Where(s => !string.IsNullOrWhiteSpace(s)));
                returnData["receivedAt"] = receivedAt;
                returnData["receivedBy"] = receiverName;
                directReturnUpdate = returnData.ToJsonString();
            }
            var isReturnActive = existingDirectReturn != null &&
                (existingDirectReturn.Contains("\"status\":\"ReturnRequested\"") || existingDirectReturn.Contains("\"status\": \"ReturnRequested\"") ||
                 existingDirectReturn.Contains("\"status\":\"ArrivedAtWarehouse\"") || existingDirectReturn.Contains("\"status\": \"ArrivedAtWarehouse\"") ||
                 existingDirectReturn.Contains("\"status\":\"InspectionAssigned\"") || existingDirectReturn.Contains("\"status\": \"InspectionAssigned\""));
            if (nextStatus == "Delivered" && isReturnActive && !input.CancelReturn)
            {
                failure = Conflict("Đơn hàng đang trong quy trình hoàn hàng trực tiếp, không thể xác nhận đã giao.");
                return;
            }

            if (requestedReturn != null && !startsReturn && !input.CancelReturn)
            {
                failure = Conflict("Dùng thao tác nhận hàng, phân công và cất hàng tại Nhập lại hàng hoàn.");
                return;
            }
            if (input.DirectReturn != null && (input.DirectReturn.Contains("\"status\":\"InspectionAssigned\"") || input.DirectReturn.Contains("\"status\": \"InspectionAssigned\"")))
            {
                if (!new[] { "BUSINESS_OWNER", "OWNER", "ADMIN", "MANAGER", "WAREHOUSE_MANAGER" }.Any(caller.Roles.Contains))
                {
                    failure = Forbid();
                    return;
                }
            }
            var issued = order.Items
                .Where(i => !i.ReplacedByItemId.HasValue
                && (i.Notes == null || !i.Notes.Contains("[REMOVED_FROM_HANDOVER]"))
                && (i.WasIssued || i.Status == "pass"))
                    .ToList();
            if (input.OnSiteRepair != null)
            {
                JsonObject? repairData;
                try
                {
                    repairData = JsonNode.Parse(input.OnSiteRepair) as JsonObject;
                }
                catch (System.Text.Json.JsonException) { failure = BadRequest("Thông tin giao việc sửa chữa không hợp lệ."); return; }
                if (repairData == null)
                {
                    failure = BadRequest("Thông tin giao việc sửa chữa không hợp lệ.");
                    return;
                }
                var oldRepair = DispatchOrderCompletionPolicy.ReadSection(order.WorkflowData, "ON_SITE_REPAIR");
                if (repairData["status"]?.ToString() == "Assigned")
                {
                    if (!new[] { "SALE_STAFF", "SALE" }.Any(caller.Roles.Contains))
                    {
                        failure = Forbid();
                        return;
                    }
                    var assigningExisting = oldRepair?["status"]?.ToString() == "Requested";
                    if (dispatch.Status is not ("Delivering" or "Delivered") || !DispatchOrderCompletionPolicy.CanRequestReturn(order.WorkflowData, DateTime.UtcNow)
                        || existingReturn?["status"]?.ToString() is "ReturnRequested" or "ArrivedAtWarehouse" or "RepairAssigned"
                        || !assigningExisting && oldRepair != null && oldRepair["status"]?.ToString() is not ("Cancelled" or "Approved")
                        || !assigningExisting && oldRepair?["status"]?.ToString() == "Approved" && (oldRepair["repairResult"]?.ToString() == "Unrepairable" && oldRepair["liquidationStoredAt"] == null
                            || oldRepair["hasSurplusParts"]?.ToString().Equals("true", StringComparison.OrdinalIgnoreCase) == true
                                && oldRepair["sparePartsReturned"]?.ToString().Equals("true", StringComparison.OrdinalIgnoreCase) != true))
                    {
                        failure = Conflict("Đơn đã hết thời hạn 7 ngày hoặc đang có yêu cầu xử lý.");
                        return;
                    }
                    var technicianId = JsonInteger(repairData["staffId"]);
                    var assignedTechnician = await db.Users
                        .Include(u => u.Role)
                        .SingleOrDefaultAsync(u => u.UserId == technicianId, ct);
                    if (assignedTechnician?.IsActive != true || assignedTechnician.Role.RoleCode is not ("TECHNICIAN" or "REPAIR_TECHNICIAN"))
                    {
                        failure = BadRequest("Chọn KTV đang hoạt động.");
                        return;
                    }
                    repairData["staffName"] = assignedTechnician.FullName;
                    repairData["assignedAt"] = DateTime.UtcNow;
                    if (assigningExisting && (oldRepair!["instrumentIds"] is not JsonArray requestIds || repairData["instrumentIds"] is not JsonArray assignedIds
                        || !requestIds
                            .Select(n => n!.ToString())
                            .Order()
                            .SequenceEqual(assignedIds.Select(n => n!.ToString()).Order()))
                    )
                    {
                        failure = Conflict("Phân công phải giữ nguyên các đàn Sales đã yêu cầu sửa.");
                        return;
                    }
                    if (repairData["instrumentIds"] is not JsonArray selected || selected.Count == 0
                        || selected.Any(n => n is not JsonValue value || !value.TryGetValue<long>(out var instrumentId)
                            || !issued.Any(i => i.InstrumentId == instrumentId && i.Notes?.Contains("[CUSTOMER_RETURN_RECEIVED]", StringComparison.Ordinal) != true))
                        || selected.Select(n => n!.ToString()).Distinct().Count() != selected.Count)
                    {
                        failure = BadRequest("Chọn ít nhất một đàn hợp lệ trong đơn xuất để giao sửa chữa.");
                        return;
                    }
                    if (assigningExisting)
                    {
                        repairData = oldRepair!.DeepClone().AsObject();
                        repairData["status"] = "Assigned";
                        repairData["staffId"] = technicianId;
                        repairData["staffName"] = assignedTechnician.FullName;
                        repairData["assignedAt"] = DateTime.UtcNow;
                    }
                    else
                    {
                        if (string.IsNullOrWhiteSpace(repairData["issueDescription"]?.ToString()))
                        {
                            failure = BadRequest("Nhập mô tả sự cố.");
                            return;
                        }
                        repairData = new JsonObject
                        {
                            ["status"] = "Assigned",
                            ["staffId"] = technicianId,
                            ["staffName"] = assignedTechnician.FullName,
                            ["assignedAt"] = DateTime.UtcNow,
                            ["requestedAt"] = DateTime.UtcNow,
                            ["requestedByUserId"] = actor.UserId.Value,
                            ["issueDescription"] = repairData["issueDescription"]?.ToString().Trim(),
                            ["instrumentIds"] = selected.DeepClone(),
                            ["deadline"] = repairData["deadline"]?.DeepClone(),
                            ["notes"] = repairData["notes"]?.DeepClone()
                        };
                    }
                }
                else if (repairData["status"]?.ToString() == "Requested")
                {
                    if (!new[] { "SALE_STAFF", "SALE" }.Any(caller.Roles.Contains))
                    {
                        failure = Forbid();
                        return;
                    }
                    if (dispatch.Status is not ("Delivering" or "Delivered") || !DispatchOrderCompletionPolicy.CanRequestReturn(order.WorkflowData, DateTime.UtcNow)
                        || existingReturn?["status"]?.ToString() is "ReturnRequested" or "ArrivedAtWarehouse" or "RepairAssigned"
                        || oldRepair != null && oldRepair["status"]?.ToString() is not ("Cancelled" or "Approved")
                        || oldRepair?["status"]?.ToString() == "Approved" && (oldRepair["repairResult"]?.ToString() == "Unrepairable" && oldRepair["liquidationStoredAt"] == null
                            || oldRepair["hasSurplusParts"]?.ToString().Equals("true", StringComparison.OrdinalIgnoreCase) == true
                                && oldRepair["sparePartsReturned"]?.ToString().Equals("true", StringComparison.OrdinalIgnoreCase) != true))
                    {
                        failure = Conflict("Đơn đã hết thời hạn 7 ngày hoặc đang có yêu cầu xử lý.");
                        return;
                    }
                    if (string.IsNullOrWhiteSpace(repairData["issueDescription"]?.ToString())
                        || repairData["instrumentIds"] is not JsonArray selection || selection.Count == 0
                        || selection.Any(n => !issued.Any(i => i.InstrumentId == JsonInteger(n)
                            && i.Notes?.Contains("[CUSTOMER_RETURN_RECEIVED]", StringComparison.Ordinal) != true))
                        || selection.Select(n => JsonInteger(n)).Distinct().Count() != selection.Count)
                    {
                        failure = BadRequest("Chọn đàn và nhập mô tả sự cố.");
                        return;
                    }
                    repairData.Remove("staffId");
                    repairData.Remove("staffName");
                    repairData.Remove("assignedAt");
                    repairData["requestedAt"] = DateTime.UtcNow;
                    repairData["requestedByUserId"] = actor.UserId.Value;
                }
                else if (repairData["status"]?.ToString() == "Approved" && oldRepair?["status"]?.ToString() == "Assigned")
                {
                    if (!new[] { "REPAIR_TECHNICIAN", "TECHNICIAN" }.Any(caller.Roles.Contains)
                        || oldRepair["staffId"]?.ToString() != actor.UserId.Value.ToString())
                    {
                        failure = Forbid();
                        return;
                    }
                }
                else if (oldRepair?["instrumentIds"] is JsonArray originalSelection)
                {
                    if (repairData["instrumentIds"] is JsonArray changedSelection
                        && !originalSelection
                            .Select(n => n!.ToString())
                            .Order()
                            .SequenceEqual(changedSelection.Select(n => n!.ToString()).Order()))
                    {
                        failure = Conflict("Không được thay đổi danh sách đàn trong lúc xử lý nhiệm vụ sửa chữa.");
                        return;
                    }
                    repairData["instrumentIds"] = originalSelection.DeepClone();
                }
                onSiteRepairUpdate = repairData.ToJsonString();
            }
            var returning = issued
                .Where(i => SelectedForReturn(i.InstrumentId)
                && InventoryLifecycle.NormalizeCondition(i.IssuedCondition ?? i.Instrument.Condition) != "Unrepairable")
                    .ToList();
            var previousOnsite = DispatchOrderCompletionPolicy.ReadSection(order.WorkflowData, "ON_SITE_REPAIR");
            var reviewedOnsite = onSiteRepairUpdate == null ? null
                : DispatchOrderCompletionPolicy.ReadSection($"[ON_SITE_REPAIR:{onSiteRepairUpdate}:ON_SITE_REPAIR]", "ON_SITE_REPAIR");
            var technicianStoresFailedOnsiteRepair = input.OnSiteRepair != null
                && input.ReturnLocationId.HasValue
                && new[] { "REPAIR_TECHNICIAN", "TECHNICIAN" }.Any(caller.Roles.Contains)
                && previousOnsite?["status"]?.ToString() == "Assigned"
                && previousOnsite["staffId"]?.ToString() == actor.UserId.Value.ToString()
                && reviewedOnsite?["status"]?.ToString() == "Approved"
                && reviewedOnsite["repairResult"]?.ToString() == "Unrepairable";
            if (technicianStoresFailedOnsiteRepair)
            {
                // The assigned technician has the piano physically with them after the
                // failed on-site repair, so completing their report also receives it.
                // No separate Owner assignment/approval is required for warehouse storage.
                nextStatus = "Returned";
                var technicianLocation = await db.WarehouseLocations
                    .AsNoTracking()
                    .SingleOrDefaultAsync(location => location.LocationId == input.ReturnLocationId, ct);
                if (technicianLocation == null || !technicianLocation.IsActive || !IsLiquidationLocation(technicianLocation))
                {
                    failure = BadRequest("KTV phải chọn vị trí đàn đang hoạt động trong khu thanh lý để cất đàn.");
                    return;
                }
            }
            var approvedOnsiteFailure = input.OnSiteRepair != null
                && (technicianStoresFailedOnsiteRepair || new[] { "BUSINESS_OWNER", "ADMIN", "MANAGER", "WAREHOUSE_MANAGER" }.Any(caller.Roles.Contains))
                && previousOnsite?["status"]?.ToString() is "Assigned" or "Reported"
                && reviewedOnsite?["status"]?.ToString() == "Approved" && reviewedOnsite["repairResult"]?.ToString() == "Unrepairable";
            if (nextStatus == "Returned" && dispatch.Status is "Delivering" or "Returning" && !input.ReceiveIntoLiquidation
                && !approvedOnsiteFailure && returning.Any(i => InventoryLifecycle.NormalizeCondition(i.IssuedCondition ?? i.Instrument.Condition) == "New"))
            {
                failure = Conflict("Đàn mới nhận hoàn phải chọn vị trí chờ kiểm tra và kỹ thuật viên phụ trách.");
                return;
            }
            var inspectionDecisions = new List<(OutboundOrderItem Item, DispatchReturnInspectionDto Result, WarehouseLocation Location)>();
            if (input.ReturnInspectionResults != null)
            {
                var manager = new[] { "BUSINESS_OWNER", "ADMIN", "MANAGER", "WAREHOUSE_MANAGER" }.Any(caller.Roles.Contains);
                if (!manager && (!new[] { "REPAIR_TECHNICIAN", "TECHNICIAN" }.Any(caller.Roles.Contains)
                    || existingReturn?["technicianId"]?.ToString() != actor.UserId.Value.ToString()))
                {
                    failure = Forbid();
                    return;
                }
                if (dispatch.Status != "Returned" || nextStatus != "Returned" || existingReturn?["status"]?.ToString() != "InspectionAssigned"
                    || existingReturn["inspectionItemIds"] is not JsonArray expectedIds || !dispatch.ReturnReceivingRecordId.HasValue
                    || input.ReceiveIntoLiquidation || input.ReceiveReturnAccessoriesOnly || input.CancelReturn
                    || input.PaymentStatus != null || input.DirectReturn != null)
                {
                    failure = Conflict("Đơn không còn ở bước kiểm tra đàn mới nhận hoàn.");
                    return;
                }
                var expectedItems = returning
                    .Where(i => expectedIds.Any(n => n?.ToString() == i.InstrumentId.ToString()))
                    .ToList();
                if (expectedItems.Count != expectedIds.Count || input.ReturnInspectionResults.Count != expectedItems.Count
                    || input.ReturnInspectionResults
                        .Select(r => r.InstrumentId)
                        .Distinct()
                        .Count() != expectedItems.Count
                    || input.ReturnInspectionResults.Any(r => !expectedItems.Any(i => i.InstrumentId == r.InstrumentId)))
                {
                    failure = BadRequest("Cần báo cáo đầy đủ từng đàn được giao kiểm tra.");
                    return;
                }
                foreach (var result in input.ReturnInspectionResults)
                {
                    var item = expectedItems.Single(i => i.InstrumentId == result.InstrumentId);
                    if (item.Instrument.Status != "PendingInspection" || InventoryLifecycle.NormalizeCondition(item.Instrument.Condition) != "Used")
                    {
                        failure = Conflict("Đàn không còn ở trạng thái chờ kiểm tra nhận hoàn.");
                        return;
                    }
                    var destination = await db.WarehouseLocations
                        .AsNoTracking()
                        .SingleOrDefaultAsync(l => l.LocationId == result.LocationId, ct);
                    if (result.Decision is not ("Resale" or "Liquidation") || string.IsNullOrWhiteSpace(result.Notes)
                        || destination == null || !destination.IsActive || destination.LocationType != "INSTRUMENT"
                        || (result.Decision == "Liquidation" ? !IsLiquidationLocation(destination) : IsLiquidationLocation(destination)))
                    {
                        failure = BadRequest("Chọn kết luận, vị trí phù hợp và ghi chú kiểm tra cho từng đàn.");
                        return;
                    }
                    if (await InstrumentStorageAvailability.IsHeldByAnother(db, destination.LocationId, item.InstrumentId, ct))
                    {
                        failure = Conflict("Vị trí lưu kho đang giữ chỗ cho đàn khác.");
                        return;
                    }
                    inspectionDecisions.Add((item, result, destination));
                }
            }
            else if (!startsReturn && existingReturn?["inspectionItemIds"] is JsonArray && input.DirectReturn != null)
            {
                failure = Conflict("Dùng thao tác báo cáo kiểm tra từng đàn để hoàn tất nhận hoàn.");
                return;
            }
            var returnsAfterCompletion = (dispatch.Status == "Delivered" && nextStatus == "Returning")
                || (dispatch.Status == "Returned" && startsReturn)
                || (dispatch.Status == "Returning" && nextStatus == "Returned")
                || (input.CancelReturn && nextStatus == "Delivered");
            if (nextStatus == "Returning" && returning.Count == 0)
            {
                failure = Conflict("Đơn không có đàn đủ điều kiện nhận hoàn.");
                return;
            }
            if (nextStatus != dispatch.Status && (issued.Count == 0 || issued
                .Where(i => i.Notes?.Contains("[CUSTOMER_RETURN_RECEIVED]", StringComparison.Ordinal) != true)
                .Any(i => i.Instrument.Status != "Dispatching"
                && !(returnsAfterCompletion && (i.Instrument.Status == "Sold"
                    || (i.Instrument.Status == "Scrapped" && InventoryLifecycle.NormalizeCondition(i.IssuedCondition ?? i.Instrument.Condition) == "Unrepairable"))))))
            {
                failure = Conflict("Sản phẩm không còn ở trạng thái Đang xuất.");
                return;
            }
            var returnLocations = new Dictionary<long, long>();
            if (nextStatus == "Returned" && dispatch.Status != "Returned")
            {
                if (returning.Count == 0)
                {
                    failure = Conflict("Hàng thanh lý không được hoàn. Đơn không có sản phẩm đủ điều kiện nhận lại.");
                    return;
                }
                if (await db.CustomerReturns.AnyAsync(r => returning
                    .Select(i => i.OutboundOrderItemId)
                    .Contains(r.OutboundOrderItemId), ct))
                {
                    failure = Conflict("Sản phẩm đã có phiếu hoàn hàng.");
                    return;
                }
                var activeLocations = await db.WarehouseLocations
                    .Where(l => l.IsActive)
                    .Select(l => l.LocationId)
                    .ToListAsync(ct);
                var liquidationLoc = await db.WarehouseLocations
                    .Where(l => l.IsActive && (l.Zone.Contains("Thanh Lý") || l.LocationName.Contains("Thanh Lý")))
                    .Select(l => l.LocationId)
                    .FirstOrDefaultAsync(ct);
                foreach (var item in returning)
                {
                    var locationId = input.ReceiveIntoLiquidation && InventoryLifecycle.NormalizeCondition(item.IssuedCondition ?? item.Instrument.Condition) == "New"
                        ? input.InspectionLocationId!.Value : input.ReturnLocationId ?? (liquidationLoc != 0 ? liquidationLoc : item.FromLocationId);
                    if (!activeLocations.Contains(locationId))
                    {
                        failure = BadRequest("Vị trí kho không còn hoạt động. Hãy chọn vị trí nhận hoàn.");
                        return;
                    }
                    if (await InstrumentStorageAvailability.IsHeldByAnother(db, locationId, item.InstrumentId, ct))
                    {
                        failure = Conflict("Vị trí nhận hoàn đang giữ chỗ cho đàn khác.");
                        return;
                    }
                    returnLocations[item.OutboundOrderItemId] = locationId;
                }
            }

            var now = DateTime.UtcNow;
            var before = $"{dispatch.Status}; {dispatch.PaymentStatus}; deposit={dispatch.DepositAmount}";
            if (inspectionDecisions.Count > 0)
            {
                var receipt = await db.ReceivingRecords
                    .Include(r => r.Instruments)
                    .Include(r => r.QuantityEntries)
                    .SingleAsync(r => r.ReceivingRecordId == dispatch.ReturnReceivingRecordId, ct);
                var completedInspection = existingReturn!.DeepClone().AsObject();
                var results = new JsonArray();
                foreach (var (item, result, destination) in inspectionDecisions)
                {
                    var instrument = item.Instrument;
                    var fromLocation = instrument.LocationId;
                    instrument.Condition = result.Decision == "Resale" ? "Used" : "Unrepairable";
                    instrument.Status = result.Decision == "Resale" ? "Available" : "PendingDisposal";
                    instrument.LocationId = destination.LocationId;
                    instrument.UpdatedAt = now;
                    await InventoryValuation.AssignVersionAsync(db, instrument, ct);
                    await db.SaveChangesAsync(ct);
                    var row = receipt.Instruments.Single(r => r.MaterialisedInstrumentId == instrument.InstrumentId);
                    row.Condition = instrument.Condition;
                    row.LocationId = instrument.LocationId;
                    row.InspectionResult = result.Decision == "Resale" ? "Passed" : "Failed";
                    row.IsRepairable = result.Decision == "Resale";
                    row.UpdatedAt = now;
                    row.Notes = result.Notes!.Trim();
                    foreach (var entry in receipt.QuantityEntries.Where(e => e.Notes?.StartsWith($"Serial: {instrument.SerialNumber};", StringComparison.Ordinal) == true))
                    {
                        entry.LocationId = destination.LocationId;
                    }

                    var customerReturn = await db.CustomerReturns.SingleAsync(r => r.OutboundOrderItemId == item.OutboundOrderItemId);
                    customerReturn.Status = "Inspected";
                    customerReturn.LocationId = destination.LocationId;
                    db.InventoryTransactions.Add(new InventoryTransaction
                    {
                        InstrumentId = instrument.InstrumentId,
                        TransactionType = "ReturnInspection",
                        FromLocationId = fromLocation,
                        ToLocationId = destination.LocationId,
                        ReferenceType = "DispatchOrder",
                        ReferenceId = id,
                        PerformedBy = actor.UserId.Value,
                        TransactionDate = now,
                        Notes = $"{result.Decision}: {result.Notes!.Trim()}"
                    });
                    results.Add(new JsonObject
                    {
                        ["instrumentId"] = instrument.InstrumentId,
                        ["serialNumber"] = instrument.SerialNumber,
                        ["decision"] = result.Decision,
                        ["notes"] = result.Notes!.Trim(),
                        ["locationId"] = destination.LocationId,
                        ["locationName"] = destination.LocationName ?? destination.LocationCode
                    });
                }
                completedInspection["status"] = "Completed";
                completedInspection["inspectionResults"] = results;
                completedInspection["inspectedAt"] = now;
                completedInspection["inspectedByUserId"] = actor.UserId.Value;
                completedInspection["inspectedBy"] = await db.Users
                    .Where(u => u.UserId == actor.UserId)
                    .Select(u => u.FullName)
                    .FirstOrDefaultAsync(ct);
                completedInspection["isRepairable"] = inspectionDecisions.Any(r => r.Result.Decision == "Resale");
                directReturnUpdate = completedInspection.ToJsonString();
            }
            if (accessoryReturns.Count > 0)
            {
                var returnData = JsonNode.Parse(directReturnUpdate ?? existingDirectReturn ?? "{}")!.AsObject();
                var receivedAccessories = returnData["receivedAccessories"]?.DeepClone() as JsonArray ?? new JsonArray();
                foreach (var (item, location) in accessoryReturns)
                {
                    var accessory = item.Accessory!;
                    var quantity = existingReturn?["accessoryItems"] is JsonArray accessoryPlan
                        ? (int)JsonInteger(accessoryPlan.Single(n => JsonInteger(n?["orderHandoverItemId"]) == item.OrderHandoverItemId)?["quantity"])!.Value
                        : DispatchAccessoryQuantity(item);
                    var stockBefore = accessory.StockQuantity;
                    accessory.StockQuantity = checked(stockBefore + quantity);
                    accessory.LocationId = location.LocationId;
                    accessory.UpdatedAt = now;
                    var totalReturned = ReturnedAccessoryQuantity(item) + quantity;
                    item.Notes = System.Text.RegularExpressions.Regex.Replace(item.Notes ?? "", @"\n?\[CUSTOMER_RETURN_QUANTITY:\d+\]", "")
                        + $"\n[CUSTOMER_RETURN_QUANTITY:{totalReturned}]"
                        + (totalReturned >= DispatchAccessoryQuantity(item) ? "\n[CUSTOMER_RETURN_RESTOCKED]" : "");
                    receivedAccessories.Add(new JsonObject
                    {
                        ["orderHandoverItemId"] = item.OrderHandoverItemId,
                        ["accessoryId"] = accessory.AccessoryId,
                        ["accessoryName"] = accessory.AccessoryName,
                        ["quantity"] = quantity,
                        ["unit"] = accessory.Unit,
                        ["locationId"] = location.LocationId,
                        ["locationName"] = string.Join(" / ", new[] { location.Zone, location.Aisle, location.Rack, location.LocationCode }.Where(s => !string.IsNullOrWhiteSpace(s))),
                        ["receivedAt"] = now,
                        ["receivedByUserId"] = actor.UserId.Value
                    });
                    db.BusinessAuditEntries.Add(new BusinessAuditEntry
                    {
                        EntityType = "Accessory",
                        EntityId = accessory.AccessoryId,
                        Action = "CustomerReturn",
                        BeforeValue = $"stock={stockBefore}",
                        AfterValue = $"stock={accessory.StockQuantity}; quantity={quantity}; location={location.LocationId}; dispatch={id}; handoverItem={item.OrderHandoverItemId}",
                        PerformedBy = actor.UserId.Value
                    });
                }
                var updatedAccessoryPlan = GetOutboundOrderByIdQueryHandler
                    .ReadAccessories(order.WorkflowData)
                    .ToList();
                foreach (var (returnedItem, _) in accessoryReturns)
                {
                    var plannedItem = updatedAccessoryPlan.FirstOrDefault(item => item.AccessoryId == returnedItem.AccessoryId);
                    if (plannedItem != null)
                    {
                        plannedItem.Notes = returnedItem.Notes;
                    }
                }
                order.WorkflowData = UpsertSection(
                    order.WorkflowData,
                    "ACCESSORY_ITEMS",
                    System.Text.Json.JsonSerializer.Serialize(updatedAccessoryPlan,
                        new System.Text.Json.JsonSerializerOptions(System.Text.Json.JsonSerializerDefaults.Web)));
                returnData["receivedAccessories"] = receivedAccessories;
                directReturnUpdate = returnData.ToJsonString();
            }
            // Older API versions accepted Status=Returned but ignored ReceiveIntoLiquidation.
            // Finish those existing receipts without creating a second customer return.
            if (input.ReceiveIntoLiquidation && dispatch.Status == "Returned")
            {
                var receipt = await db.ReceivingRecords
                    .Include(r => r.Instruments)
                    .Include(r => r.QuantityEntries)
                    .SingleOrDefaultAsync(r => r.ReceivingRecordId == dispatch.ReturnReceivingRecordId, ct);
                if (receipt == null || returning.Count == 0)
                {
                    failure = Conflict("Không tìm thấy phiếu nhập hoàn để hoàn tất chuyển thanh lý.");
                    return;
                }
                if (returning.Any(item => item.Instrument.Status is not ("Out-for-repair" or "PendingDisposal")
                    || !receipt.Instruments.Any(row => row.MaterialisedInstrumentId == item.InstrumentId
                        && row.LocationId == item.Instrument.LocationId)))
                {
                    failure = Conflict("Đàn đã thay đổi trạng thái hoặc vị trí sau khi nhập hoàn. Vui lòng tải lại để kiểm tra.");
                    return;
                }
                var instrumentIds = returning.Select(item => item.InstrumentId).ToList();
                if (await db.RepairOrders.AnyAsync(r => instrumentIds.Contains(r.InstrumentId)
                    && r.Status != "COMPLETED" && r.Status != "CANCELLED"
                    && r.Status != "UNREPAIRABLE" && r.Status != "NOT_FOUND", ct))
                {
                    failure = Conflict("Đàn đang có nhiệm vụ sửa chữa chưa hoàn tất.");
                    return;
                }

                foreach (var item in returning)
                {
                    var instrument = item.Instrument;
                    var oldLocationId = instrument.LocationId;
                    var requiresInspection = InventoryLifecycle.NormalizeCondition(item.IssuedCondition ?? instrument.Condition) == "New";
                    var destinationId = requiresInspection ? input.InspectionLocationId : input.ReturnLocationId;
                    if (destinationId.HasValue && await InstrumentStorageAvailability.IsHeldByAnother(db, destinationId.Value, instrument.InstrumentId, ct))
                    {
                        failure = Conflict("Vị trí nhận hoàn đang giữ chỗ cho đàn khác.");
                        return;
                    }
                    item.IssuedCondition ??= InventoryLifecycle.NormalizeCondition(instrument.Condition);
                    instrument.Condition = requiresInspection ? "Used" : "Unrepairable";
                    instrument.Status = requiresInspection ? "PendingInspection" : "PendingDisposal";
                    instrument.LocationId = destinationId;
                    instrument.UpdatedAt = now;
                    await InventoryValuation.AssignVersionAsync(db, instrument, ct);
                    await db.SaveChangesAsync(ct);
                    var row = receipt.Instruments.Single(r => r.MaterialisedInstrumentId == instrument.InstrumentId);
                    row.Condition = instrument.Condition;
                    row.LocationId = instrument.LocationId;
                    row.InspectionResult = requiresInspection ? "Pending" : "Failed";
                    row.IsRepairable = requiresInspection;
                    row.UpdatedAt = now;
                    var returnKey = $"dispatch-return-{dispatch.DispatchOrderId}-{item.OutboundOrderItemId}";
                    var customerReturn = await db.CustomerReturns.SingleOrDefaultAsync(r => r.RequestKey == returnKey, ct);
                    if (customerReturn != null)
                    {
                        customerReturn.LocationId = instrument.LocationId;
                        customerReturn.Status = requiresInspection ? "Received" : "Inspected";
                    }
                    db.InventoryTransactions.Add(new InventoryTransaction
                    {
                        InstrumentId = instrument.InstrumentId,
                        TransactionType = requiresInspection ? "CustomerReturn" : "LiquidationDisposal",
                        FromLocationId = oldLocationId,
                        ToLocationId = instrument.LocationId,
                        ReferenceType = "DispatchOrder",
                        ReferenceId = dispatch.DispatchOrderId,
                        PerformedBy = actor.UserId.Value,
                        TransactionDate = now,
                        Notes = $"Hoàn tất nhận hàng hoàn {order.OrderCode}: chuyển Chờ thanh lý."
                    });
                }
                foreach (var item in returning)
                {
                    foreach (var entry in receipt.QuantityEntries.Where(e => e.Notes?.StartsWith($"Serial: {item.Instrument.SerialNumber};", StringComparison.Ordinal) == true))
                    {
                        entry.LocationId = item.Instrument.LocationId;
                    }
                }

                receipt.Notes = $"Nhập hoàn từ phiếu xuất {order.OrderCode}; đàn mới chuyển đàn cũ chờ kiểm định, các đàn khác chuyển Chờ thanh lý.";
                receipt.UpdatedAt = now;
            }
            if (nextStatus == "Delivering" && dispatch.Status == "PendingDispatch")
            {
                var effDelivery = input.DeliveryInfo ?? ExtractSection(order.WorkflowData, "DELIVERY_INFO");
                if (string.IsNullOrWhiteSpace(effDelivery))
                {
                    failure = BadRequest("Trước khi chuyển sang trạng thái Đang giao phải điền đầy đủ thông tin giao hàng.");
                    return;
                }
                dispatch.DispatchedAt = now;
            }
            if (nextStatus == "Delivered" && (dispatch.Status == "Delivering" || DispatchOrderCompletionPolicy.CanCompletePartialReturn(dispatch)))
            {
                dispatch.DeliveredAt = now;
                order.DeliveredAt = now;
                foreach (var item in issued.Where(i => i.Notes?.Contains("[CUSTOMER_RETURN_RECEIVED]", StringComparison.Ordinal) != true))
                {
                    item.Instrument.Status = InventoryLifecycle.NormalizeCondition(item.IssuedCondition ?? item.Instrument.Condition) == "Unrepairable" ? "Scrapped" : "Sold";
                    item.Instrument.WarrantyExpirationDate = DispatchOrderCompletionPolicy.WarrantyExpirationDate(now);
                    item.Instrument.UpdatedAt = now;
                }
            }
            if (nextStatus == "Returned" && dispatch.Status is ("Delivering" or "Returning"))
            {
                var directReturnJson = directReturnUpdate ?? ExtractSection(order.WorkflowData, "DIRECT_RETURN");
                var isDirectReturnMismatch = directReturnJson?.Contains("\"isProductMatched\":false") == true
                    || directReturnJson?.Contains("\"isProductMatched\": false") == true;
                var isDirectRepairable = directReturnJson?.Contains("\"isRepairable\":true") == true
                    || directReturnJson?.Contains("\"isRepairable\": true") == true;

                var isUnrepairable = input.ReceiveIntoLiquidation || isDirectReturnMismatch || approvedOnsiteFailure
                    || (!isDirectRepairable && (string.Equals(input.ReturnCondition, "Unrepairable", StringComparison.OrdinalIgnoreCase)
                    || input.OnSiteRepair?.Contains("\"status\":\"Unrepairable\"") == true
                    || ExtractSection(order.WorkflowData, "ON_SITE_REPAIR")?.Contains("\"status\":\"Unrepairable\"") == true));

                var targetCond = isUnrepairable ? "Unrepairable" : "Used";
                var targetStatus = isUnrepairable ? "PendingDisposal" : "Out-for-repair";

                if (isDirectReturnMismatch)
                {
                    nextPayment = dispatch.PaymentStatus; // Do not refund if product mismatch
                }

                var receiptNote = isDirectReturnMismatch
                    ? $"Hàng hoàn sai lệch từ đơn {order.OrderCode} — Không đúng sản phẩm gửi đi. Chuyển khu vực thanh lý. Từ chối hoàn tiền."
                    : (isUnrepairable
                        ? $"Nhập hoàn từ phiếu xuất {order.OrderCode}; đơn đang xuất DSP-{order.OutboundOrderId:D6}. Đàn không thể sửa chữa — chuyển chờ thanh lý."
                        : $"Nhập hoàn từ phiếu xuất {order.OrderCode}; đơn đang xuất DSP-{order.OutboundOrderId:D6}. Đàn có thể sửa chữa.");
                if (input.ReceiveIntoLiquidation && returning.Any(i => InventoryLifecycle.NormalizeCondition(i.IssuedCondition ?? i.Instrument.Condition) == "New"))
                {
                    receiptNote = $"Nhập hoàn từ phiếu xuất {order.OrderCode}: đàn mới chuyển đàn cũ chờ KTV kiểm định; các đàn khác chuyển Chờ thanh lý.";
                }

                var receivingCode = $"RH-{dispatch.DispatchOrderId}";
                if (await db.ReceivingRecords.AnyAsync(r => r.ReceivingCode == receivingCode, ct))
                {
                    receivingCode += $"-{returning.First().OutboundOrderItemId}";
                }

                var receipt = new ReceivingRecord
                {
                    ReceivingCode = receivingCode,
                    Status = "Completed",
                    CreatedBy = actor.UserId.Value,
                    ReceivedDate = now,
                    CreatedAt = now,
                    UpdatedAt = now,
                    Notes = receiptNote
                };
                foreach (var item in returning)
                {
                    var instrument = item.Instrument;
                    var requiresInspection = input.ReceiveIntoLiquidation && InventoryLifecycle.NormalizeCondition(item.IssuedCondition ?? instrument.Condition) == "New";
                    item.Notes = $"{item.Notes}\n[CUSTOMER_RETURN_RECEIVED]";
                    item.IssuedCondition ??= InventoryLifecycle.NormalizeCondition(instrument.Condition);
                    var instrumentCondition = requiresInspection ? "Used" : targetCond;
                    instrument.Condition = instrumentCondition;
                    instrument.Status = requiresInspection ? "PendingInspection" : targetStatus;
                    instrument.LocationId = returnLocations[item.OutboundOrderItemId];
                    instrument.ReceivedAt = now;
                    instrument.UpdatedAt = now;

                    decimal priorRepairCost = 0;
                    decimal effectivePurchasePrice = instrument.PurchasePrice;
                    if (!isUnrepairable)
                    {
                        priorRepairCost = await InventoryValuation.SpentRepairCostAsync(db, instrument.InstrumentId, ct);
                        effectivePurchasePrice = instrument.PurchasePrice + priorRepairCost;
                        instrument.PurchasePrice = effectivePurchasePrice;
                        instrument.CurrentCostPrice = effectivePurchasePrice;
                    }

                    await InventoryValuation.AssignVersionAsync(db, instrument, ct);
                    // Make the price version available to the next returned serial.
                    await db.SaveChangesAsync(ct);
                    receipt.Instruments.Add(new ReceivingInstrument
                    {
                        InstrumentTypeId = instrument.InstrumentTypeId,
                        ModelId = instrument.ModelId,
                        SerialNumber = instrument.SerialNumber,
                        Year = instrument.Year,
                        Origin = instrument.Origin,
                        Condition = instrumentCondition,
                        LocationId = instrument.LocationId,
                        PurchasePrice = effectivePurchasePrice,
                        CurrentCostPrice = effectivePurchasePrice,
                        InspectionResult = requiresInspection ? "Pending" : isUnrepairable ? "Failed" : "Passed",
                        IsRepairable = requiresInspection || !isUnrepairable,
                        MaterialisedInstrumentId = instrument.InstrumentId,
                        Notes = requiresInspection ? "Đàn mới nhận hoàn — chuyển đàn cũ, chờ KTV kiểm định trước khi nhập kho bán lại hoặc thanh lý." : isDirectReturnMismatch
                            ? "Hàng hoàn — sai lệch, không đúng sản phẩm gửi đi (chờ thanh lý)"
                            : (isUnrepairable
                                ? "Hàng hoàn — không thể sửa chữa (chờ thanh lý)"
                                : $"Hàng hoàn — có thể sửa chữa. Giá nhập mới: {effectivePurchasePrice:N0} ₫ (Giá nhập cũ + Chi phí sửa trước đó: {priorRepairCost:N0} ₫)"),
                        CreatedAt = now,
                        UpdatedAt = now
                    });
                    receipt.QuantityEntries.Add(new ReceivingQuantityEntry
                    {
                        InstrumentTypeId = instrument.InstrumentTypeId,
                        ModelId = instrument.ModelId,
                        LocationId = instrument.LocationId,
                        InstrumentName = instrument.Model.ModelName,
                        ContainerName = $"Hàng hoàn DSP-{order.OutboundOrderId:D6}",
                        Quantity = 1,
                        PurchaseUnitPrice = effectivePurchasePrice,
                        Notes = $"Serial: {instrument.SerialNumber}; {(requiresInspection ? "Đàn cũ / Chờ kiểm định" : isDirectReturnMismatch ? "Sai lệch / Chờ thanh lý" : (isUnrepairable ? "Không thể sửa chữa / Chờ thanh lý" : "Đàn cũ / Chờ sửa chữa"))}",
                        ReceivedAt = now,
                        CreatedBy = actor.UserId.Value,
                        CreatedAt = now
                    });
                    db.CustomerReturns.Add(new CustomerReturn
                    {
                        OutboundOrderItemId = item.OutboundOrderItemId,
                        RequestKey = $"dispatch-return-{dispatch.DispatchOrderId}-{item.OutboundOrderItemId}",
                        Reason = receipt.Notes,
                        Status = requiresInspection ? "Received" : "Inspected",
                        LocationId = instrument.LocationId,
                        CreatedBy = actor.UserId.Value,
                        ReceivedBy = actor.UserId,
                        CreatedAt = now,
                        ReceivedAt = now
                    });
                    db.InventoryTransactions.Add(new InventoryTransaction
                    {
                        InstrumentId = instrument.InstrumentId,
                        TransactionType = isDirectReturnMismatch ? "LiquidationDisposal" : "CustomerReturn",
                        ToLocationId = instrument.LocationId,
                        ReferenceType = "DispatchOrder",
                        ReferenceId = dispatch.DispatchOrderId,
                        PerformedBy = actor.UserId.Value,
                        TransactionDate = now,
                        Notes = receipt.Notes
                    });
                }
                // Liquidated instruments remain with the customer and cannot be put back into inventory.
                if (selectedReturnIds == null)
                {
                    foreach (var item in issued
                        .Except(returning)
                        .Where(i => InventoryLifecycle.NormalizeCondition(i.IssuedCondition ?? i.Instrument.Condition) == "Unrepairable"))
                    {
                        item.Instrument.Status = "Scrapped";
                        item.Instrument.UpdatedAt = now;
                    }
                }

                db.ReceivingRecords.Add(receipt);
                dispatch.ReturnReceivingRecord = receipt;
                dispatch.ReturnedAt = now;
            }
            if (input.DeliveryInfo != null)
            {
                JsonObject? delivery;
                try
                {
                    delivery = JsonNode.Parse(input.DeliveryInfo) as JsonObject;
                }
                catch (System.Text.Json.JsonException) { failure = BadRequest("Thông tin giao hàng không hợp lệ."); return; }
                if (delivery is null)
                {
                    failure = BadRequest("Thông tin giao hàng không hợp lệ.");
                    return;
                }
                var receivedAt = DispatchOrderCompletionPolicy.CustomerReceivedAt(order.WorkflowData);
                if (receivedAt.HasValue)
                {
                    delivery["customerReceivedAt"] = receivedAt.Value;
                }
                else if (delivery["customerReceivedAt"] != null)
                {
                    if (dispatch.Status != "Delivering")
                    {
                        failure = Conflict("Chỉ xác nhận khách nhận hàng khi đơn đang giao.");
                        return;
                    }
                    delivery["customerReceivedAt"] = now;
                }
                order.WorkflowData = UpsertSection(order.WorkflowData, "DELIVERY_INFO", delivery.ToJsonString());
            }
            if (input.PaymentStatus != null)
            {
                order.WorkflowData = UpsertSection(order.WorkflowData, "PAYMENT_CONFIRMED", "true");
            }
            if (input.OnSiteRepair != null)
            {
                var repairData = JsonNode.Parse(onSiteRepairUpdate!)!.AsObject();
                failure = await UpdateOnSiteStockAsync(dispatch, repairData, input.IssueOnSiteParts, ct);
                if (failure != null)
                {
                    return;
                }

                var previousRepair = DispatchOrderCompletionPolicy.ReadSection(order.WorkflowData, "ON_SITE_REPAIR");
                if ((repairData["status"]?.ToString() is "Requested" or "Assigned")
                    && (previousRepair?["status"]?.ToString() == "Approved"
                        || previousRepair?["status"]?.ToString() == "Cancelled"
                            && !string.IsNullOrWhiteSpace(previousRepair["issueDescription"]?.ToString())))
                {
                    var history = DispatchOrderCompletionPolicy.ReadSection(order.WorkflowData, "ON_SITE_REPAIR_HISTORY") ?? new JsonObject { ["requests"] = new JsonArray() };
                    if (history["requests"] is not JsonArray requests)
                    {
                        failure = Conflict("Lịch sử sửa chữa không hợp lệ.");
                        return;
                    }
                    requests.Add(previousRepair.DeepClone());
                    order.WorkflowData = UpsertSection(order.WorkflowData, "ON_SITE_REPAIR_HISTORY", history.ToJsonString());
                }
                onSiteRepairUpdate = repairData.ToJsonString();
                order.WorkflowData = UpsertSection(order.WorkflowData, "ON_SITE_REPAIR", onSiteRepairUpdate!);
            }
            if (directReturnUpdate != null)
            {
                order.WorkflowData = UpsertSection(order.WorkflowData, "DIRECT_RETURN", directReturnUpdate);
            }
            if (nextStatus == "Delivered" && dispatch.Status != "Delivered" && !input.CancelReturn
                && (DispatchOrderCompletionPolicy.CustomerReceivedAt(order.WorkflowData) == null
                    || DispatchOrderCompletionPolicy.HasBlockingAfterSales(order.WorkflowData)))
            {
                failure = Conflict("Chỉ hoàn tất sau khi khách nhận hàng và các yêu cầu sau xuất hàng đã xử lý xong.");
                return;
            }
            dispatch.Status = nextStatus;
            dispatch.UpdatedAt = now;
            dispatch.Revision++;
            order.Status = nextStatus switch
            {
                "PendingDispatch" => "PendingDispatch",
                "Returned" => "Failed",
                "Returning" => "Returning",
                "Delivered" => "Completed",
                _ => "Dispatched"
            };
            order.UpdatedAt = now;
            order.Revision++;

            db.BusinessAuditEntries.Add(new BusinessAuditEntry
            {
                EntityType = "DispatchOrder",
                EntityId = id,
                Action = "Update",
                BeforeValue = before,
                AfterValue = $"{nextStatus}; {nextPayment}; deposit={dispatch.DepositAmount}",
                PerformedBy = actor.UserId.Value
            });
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
        });
        OrderHandover? ho = null;
        var repairCostMap = new Dictionary<long, decimal>();
        if (failure == null && dispatch != null)
        {
            ho = await OutboundProjectionAsync(dispatch.OutboundOrder, ct);
            foreach (var item in dispatch.OutboundOrder.Items)
            {
                repairCostMap[item.InstrumentId] = await InventoryValuation.SpentRepairCostAsync(db, item.InstrumentId, ct);
            }
        }
        if (failure != null)
        {
            return failure;
        }

        var tickets = await WarrantyTickets()
            .Where(t => t.OutboundOrderItem.OutboundOrderId == dispatch!.OutboundOrderId)
                    .OrderBy(t => t.RequestedAt)
                        .ToListAsync(ct);
        var issues = await OnSiteSparePartIssues
            .Query(db)
            .AsNoTracking()
            .Where(i => i.DispatchOrderId == id)
            .ToListAsync(ct);
        return Ok(View(dispatch!, ho, repairCostMap, tickets, issues));
    }
}
