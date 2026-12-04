using System.Data;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Services;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.API.Controllers;

public partial class DispatchOrdersController
{
    public record WarrantyRequestInput(int Revision, long InstrumentId, long TechnicianId, string IssueDescription, IReadOnlyList<long>? InstrumentIds = null);
    public record WarrantyPartInput(long SparePartId, int Quantity);
    public record WarrantyReportInput(int Revision, string Result, IReadOnlyList<WarrantyPartInput>? Parts);

    private static JsonObject WarrantyData(DispatchOrder dispatch) =>
        DispatchOrderCompletionPolicy.ReadSection(dispatch.OutboundOrder.WorkflowData, "WARRANTY")
        ?? new JsonObject { ["requests"] = new JsonArray() };

    [HttpPost("{id:long}/warranty")]
    [Authorize(Roles = "SALE_STAFF,SALE")]
    public async Task<IActionResult> CreateWarranty(long id, WarrantyRequestInput input, CancellationToken ct)
    {
        if (actor.UserId is null) return Unauthorized();
        if (string.IsNullOrWhiteSpace(input.IssueDescription) || input.IssueDescription.Length > 2000
            || input.IssueDescription.Contains(":WARRANTY]", StringComparison.Ordinal))
            return BadRequest("Nhập mô tả sự cố, tối đa 2000 ký tự.");
        var instrumentIds = input.InstrumentIds ?? (input.InstrumentId > 0 ? new[] { input.InstrumentId } : Array.Empty<long>());
        if (instrumentIds.Count == 0 || instrumentIds.Any(instrumentId => instrumentId <= 0)
            || instrumentIds.Distinct().Count() != instrumentIds.Count)
            return BadRequest("Chọn ít nhất một đàn hợp lệ và không trùng lặp.");
        IActionResult? failure = null;
        try
        {
        await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            await using var tx = await db.Database.BeginTransactionAsync(ct);
            db.ChangeTracker.Clear();
            var dispatch = await Query().SingleOrDefaultAsync(d => d.DispatchOrderId == id, ct);
            if (dispatch == null) { failure = NotFound(); return; }
            if (dispatch.Revision != input.Revision) { failure = Conflict("Đơn đã thay đổi. Vui lòng tải lại."); return; }
            if (dispatch.Status != "Delivered") { failure = Conflict("Chỉ bảo hành đàn trong đơn đã hoàn thành."); return; }
            var items = dispatch.OutboundOrder.Items.Where(i => instrumentIds.Contains(i.InstrumentId)
                && !i.ReplacedByItemId.HasValue && (i.WasIssued || i.Status == "pass")
                && i.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true
                && i.Notes?.Contains("[CUSTOMER_RETURN_RECEIVED]", StringComparison.Ordinal) != true).ToList();
            var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7));
            if (items.Count != instrumentIds.Count || items.Any(item => item.Instrument.WarrantyExpirationDate is not { } expiry || expiry < today))
            { failure = Conflict("Đàn không thuộc đơn, đã hoàn về kho hoặc đã hết hạn bảo hành."); return; }
            var technician = await db.Users.Include(u => u.Role).SingleOrDefaultAsync(u => u.UserId == input.TechnicianId, ct);
            if (technician?.IsActive != true || technician.Role.RoleCode is not ("TECHNICIAN" or "REPAIR_TECHNICIAN"))
            { failure = BadRequest("Chọn kỹ thuật viên đang hoạt động."); return; }
            var data = WarrantyData(dispatch);
            if (data["requests"] is not JsonArray requests) { failure = Conflict("Dữ liệu bảo hành không hợp lệ."); return; }
            if (requests.Any(r => JsonInteger(r?["instrumentId"]) is long existingId && instrumentIds.Contains(existingId) && r?["status"]?.ToString() == "Assigned"))
            { failure = Conflict("Một đàn đã có yêu cầu bảo hành đang xử lý."); return; }
            foreach (var instrumentId in instrumentIds)
                requests.Add(new JsonObject { ["id"] = Guid.NewGuid().ToString("N"), ["instrumentId"] = instrumentId,
                    ["technicianId"] = input.TechnicianId, ["technicianName"] = technician.FullName ?? technician.Username,
                    ["issueDescription"] = input.IssueDescription.Trim(), ["status"] = "Assigned",
                    ["requestedByUserId"] = actor.UserId.Value, ["requestedAt"] = DateTime.UtcNow });
            dispatch.OutboundOrder.WorkflowData = UpsertSection(dispatch.OutboundOrder.WorkflowData, "WARRANTY", data.ToJsonString());
            dispatch.Revision++; dispatch.UpdatedAt = DateTime.UtcNow;
            dispatch.OutboundOrder.Revision++; dispatch.OutboundOrder.UpdatedAt = dispatch.UpdatedAt;
            await db.SaveChangesAsync(ct); await tx.CommitAsync(ct);
        });
        }
        catch (DbUpdateConcurrencyException) { return Conflict("Dữ liệu đã thay đổi. Vui lòng tải lại."); }
        return failure ?? Ok(new { success = true });
    }

    [HttpPost("{id:long}/warranty/{requestId}/report")]
    [Authorize(Roles = "REPAIR_TECHNICIAN,TECHNICIAN")]
    public async Task<IActionResult> ReportWarranty(long id, string requestId, WarrantyReportInput input, CancellationToken ct)
    {
        if (actor.UserId is null) return Unauthorized();
        if (input.Result is not ("Repaired" or "Unrepairable")) return BadRequest("Chọn kết quả sửa được hoặc không sửa được.");
        var parts = input.Parts ?? [];
        if ((input.Result == "Unrepairable" && parts.Count > 0) || parts.Any(p => p.Quantity <= 0)
            || parts.Select(p => p.SparePartId).Distinct().Count() != parts.Count)
            return BadRequest("Danh sách linh kiện không hợp lệ hoặc bị trùng.");
        IActionResult? failure = null;
        try
        {
        await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            await using var tx = db.Database.IsRelational()
                ? await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct)
                : await db.Database.BeginTransactionAsync(ct);
            db.ChangeTracker.Clear();
            var dispatch = await Query().SingleOrDefaultAsync(d => d.DispatchOrderId == id, ct);
            if (dispatch == null) { failure = NotFound(); return; }
            if (dispatch.Revision != input.Revision) { failure = Conflict("Đơn đã thay đổi. Vui lòng tải lại."); return; }
            var data = WarrantyData(dispatch);
            var request = (data["requests"] as JsonArray)?.OfType<JsonObject>().SingleOrDefault(r => r["id"]?.ToString() == requestId);
            if (request == null) { failure = NotFound(); return; }
            if (JsonInteger(request["technicianId"]) != actor.UserId) { failure = Forbid(); return; }
            if (request["status"]?.ToString() != "Assigned") { failure = Conflict("Yêu cầu đã có kết quả."); return; }
            var instrumentId = JsonInteger(request["instrumentId"]);
            if (!dispatch.OutboundOrder.Items.Any(i => i.InstrumentId == instrumentId
                && i.Notes?.Contains("[CUSTOMER_RETURN_RECEIVED]", StringComparison.Ordinal) != true))
            { failure = Conflict("Đàn đã hoàn về kho hoặc không còn thuộc đơn."); return; }
            var used = new JsonArray();
            foreach (var entry in parts.OrderBy(p => p.SparePartId))
            {
                var part = await db.SpareParts.SingleOrDefaultAsync(p => p.SparePartId == entry.SparePartId, ct);
                if (part == null || part.StockQuantity < entry.Quantity)
                { failure = Conflict("Linh kiện không tồn tại hoặc không đủ tồn kho."); return; }
                var lots = await db.SparePartLots.Where(l => l.SparePartId == entry.SparePartId && l.RemainingQuantity > 0)
                    .OrderBy(l => l.ReceivedAt).ThenBy(l => l.SparePartLotId).ToListAsync(ct);
                if (lots.Sum(l => (long)l.RemainingQuantity) > part.StockQuantity)
                { failure = Conflict("Tồn kho linh kiện và tồn theo lô chưa khớp."); return; }
                var remaining = entry.Quantity;
                var allocations = new JsonArray();
                foreach (var lot in lots)
                {
                    var take = Math.Min(remaining, lot.RemainingQuantity);
                    if (take == 0) break;
                    lot.RemainingQuantity -= take; lot.Revision++; remaining -= take;
                    allocations.Add(new JsonObject { ["lotId"] = lot.SparePartLotId, ["quantity"] = take, ["unitCost"] = lot.UnitCost });
                }
                if (remaining > 0) allocations.Add(new JsonObject { ["lotId"] = null, ["quantity"] = remaining, ["unitCost"] = part.UnitPrice });
                var before = part.StockQuantity; part.StockQuantity -= entry.Quantity; part.UpdatedAt = DateTime.UtcNow;
                used.Add(new JsonObject { ["sparePartId"] = part.SparePartId, ["partName"] = part.PartName,
                    ["partCode"] = part.PartCode, ["quantity"] = entry.Quantity, ["unit"] = part.Unit, ["allocations"] = allocations });
                db.BusinessAuditEntries.Add(new BusinessAuditEntry { EntityType = "SparePart", EntityId = part.SparePartId,
                    Action = "WarrantyUsed", BeforeValue = $"stock={before}", AfterValue = $"stock={part.StockQuantity}; quantity={entry.Quantity}; dispatch={id}; warranty={requestId}", PerformedBy = actor.UserId.Value });
            }
            request["status"] = "Completed"; request["result"] = input.Result;
            request["parts"] = used; request["reportedAt"] = DateTime.UtcNow;
            dispatch.OutboundOrder.WorkflowData = UpsertSection(dispatch.OutboundOrder.WorkflowData, "WARRANTY", data.ToJsonString());
            dispatch.Revision++; dispatch.UpdatedAt = DateTime.UtcNow;
            dispatch.OutboundOrder.Revision++; dispatch.OutboundOrder.UpdatedAt = dispatch.UpdatedAt;
            await db.SaveChangesAsync(ct); await tx.CommitAsync(ct);
        });
        }
        catch (DbUpdateConcurrencyException) { return Conflict("Đơn hoặc tồn kho đã thay đổi. Vui lòng tải lại."); }
        return failure ?? Ok(new { success = true });
    }
}
