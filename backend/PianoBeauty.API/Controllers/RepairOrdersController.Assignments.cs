using System.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Authorization;
using PianoBeauty.API.Services;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.Controllers;

public sealed partial class RepairOrdersController
{
    public sealed record AssignmentInput(List<long> InstrumentIds, long TechnicianId, DateTimeOffset Deadline, string? Notes);
    public sealed record OverdueInput(string Reason);
    public sealed record ResolveOverdueInput(string Action, DateTimeOffset? Deadline, long? TechnicianId);

    [HttpGet("assignments/{id:long}/history")]
    [Authorize(Roles = "BUSINESS_OWNER,OWNER,ADMIN")]
    public async Task<IActionResult> GetAssignmentHistory(long id, [FromServices] PianoBeautyDbContext db, CancellationToken ct)
    {
        var history = await new RepairHistoryReader(db).ReadAssignment(id, ct);
        return history is null ? NotFound(Error("Không tìm thấy đơn sửa chữa.")) : Ok(history);
    }

    [HttpPost("assignments")]
    [Authorize(Roles = "BUSINESS_OWNER,OWNER")]
    [PermissionAuthorize(PermissionCodes.RepairWrite)]
    public async Task<IActionResult> CreateAssignment(AssignmentInput input, [FromServices] PianoBeautyDbContext db, CancellationToken ct)
    {
        if (_actor.UserId is null) return Unauthorized();
        if (input.InstrumentIds is not { Count: > 0 } || input.InstrumentIds.Any(id => id <= 0)
            || input.InstrumentIds.Distinct().Count() != input.InstrumentIds.Count)
            return BadRequest(Error("Vui lòng chọn danh sách nhạc cụ hợp lệ, không trùng lặp."));
        if (input.Notes?.Length > 1000) return BadRequest(Error("Ghi chú không được vượt quá 1000 ký tự."));

        return await WriteAssignment(db, async () =>
        {
            var now = DateTime.UtcNow;
            // Keep query parameters as List<T>. With .NET 10, array.Contains inside an
            // EF Core 8 expression may bind through ReadOnlySpan<T>, which EF's
            // parameter extractor cannot compile and throws before executing SQL.
            var instrumentIds = input.InstrumentIds.Distinct().ToList();
            var closedStatuses = RepairOrder.ClosedStatuses.ToList();
            if (input.Deadline.UtcDateTime <= now) return BadRequest(Error("Hạn hoàn thành phải sau thời điểm hiện tại."));
            if (!await IsActiveTechnician(db, input.TechnicianId, ct)) return BadRequest(Error("Vui lòng chọn kỹ thuật viên đang hoạt động."));
            var instruments = await db.Instruments.Where(i => instrumentIds.Contains(i.InstrumentId)).ToListAsync(ct);
            if (instruments.Count != instrumentIds.Count) return BadRequest(Error("Có nhạc cụ đã bị xóa. Vui lòng tải lại danh sách."));
            if (instruments.Any(i => (i.Status ?? string.Empty).ToUpperInvariant() is "SOLD" or "SCRAPPED" or "LOST" or "RESERVED" or "PENDINGDISPOSAL"
                or "PENDINGDISPOSALTRANSFER" or "PENDINGINSPECTION" or "DISPATCHING" or "UNDER-REPAIR"
                || InventoryLifecycle.NormalizeCondition(i.Condition) == "Unrepairable")
                || await db.RepairOrders.AnyAsync(o => instrumentIds.Contains(o.InstrumentId) && !closedStatuses.Contains(o.Status), ct))
                return Conflict(Error("Có nhạc cụ không còn đủ điều kiện hoặc đã có đơn sửa chữa đang xử lý."));

            var assignment = new RepairAssignment { Deadline = input.Deadline.UtcDateTime };
            foreach (var instrument in instruments)
            {
                assignment.Items.Add(new RepairAssignmentItem { RepairOrder = new RepairOrder
                {
                    InstrumentId = instrument.InstrumentId, TechnicianId = input.TechnicianId, Status = "PENDING",
                    Notes = input.Notes?.Trim(), CreatedAt = now, UpdatedAt = now
                } });
                instrument.Status = "Under-repair";
                instrument.UpdatedAt = now;
            }
            db.Set<RepairAssignment>().Add(assignment);
            await db.SaveChangesAsync(ct);
            var technicianName = await TechnicianName(db, input.TechnicianId, ct);
            foreach (var item in assignment.Items)
                RecordDeadlineEvent(db, item.RepairOrder, _actor.UserId.Value, now, "RepairDeadlineCreated",
                    $"KTV phụ trách: {technicianName}. Hạn hoàn thành: {VietnamTime(assignment.Deadline)}.");
            await db.SaveChangesAsync(ct);
            return StatusCode(201, new { assignment.RepairAssignmentId, assignment.Deadline,
                RepairOrderIds = assignment.Items.Select(item => item.RepairOrderId).Order().ToArray() });
        }, ct);
    }

    [HttpPost("assignments/{id:long}/overdue-request")]
    [Authorize(Roles = "REPAIR_TECHNICIAN")]
    [PermissionAuthorize(PermissionCodes.RepairWrite)]
    public async Task<IActionResult> RequestOverdue(long id, OverdueInput input, [FromServices] PianoBeautyDbContext db, CancellationToken ct)
    {
        if (_actor.UserId is not long actorId) return Unauthorized();
        var reason = input.Reason?.Trim();
        if (string.IsNullOrWhiteSpace(reason) || reason.Length > 1000)
            return BadRequest(Error("Vui lòng nhập lý do quá hạn từ 1 đến 1000 ký tự."));
        return await WriteAssignment(db, async () =>
        {
            var assignment = await LoadAssignment(db, id, ct);
            if (assignment is null) return NotFound(Error("Không tìm thấy đơn sửa chữa."));
            var orders = OpenOrders(assignment);
            if (!orders.Any(o => o.IsAssignedTo(actorId))) return Forbid();
            var now = DateTime.UtcNow;
            if (assignment.Deadline > now) return Conflict(Error("Đơn sửa chữa chưa quá hạn."));
            if (assignment.OverdueRequestedAt.HasValue) return Conflict(Error("Lý do quá hạn đã được gửi và đang chờ Owner xử lý."));
            assignment.OverdueReason = reason;
            assignment.OverdueRequestedAt = now;
            assignment.OverdueRequestedBy = actorId;
            foreach (var order in orders)
                RecordDeadlineEvent(db, order, actorId, now, "RepairDeadlineRequested", reason);
            await db.SaveChangesAsync(ct);
            return Ok(new { assignment.OverdueRequestedAt });
        }, ct);
    }

    [HttpPost("assignments/{id:long}/overdue-resolution")]
    [Authorize(Roles = "BUSINESS_OWNER,OWNER")]
    [PermissionAuthorize(PermissionCodes.RepairWrite)]
    public async Task<IActionResult> ResolveOverdue(long id, ResolveOverdueInput input, [FromServices] PianoBeautyDbContext db, CancellationToken ct)
    {
        if (_actor.UserId is not long actorId) return Unauthorized();
        if (input.Action is not ("extend" or "cancel" or "reassign" or "unassign"))
            return BadRequest(Error("Chọn cách xử lý quá hạn hợp lệ."));
        return await WriteAssignment(db, async () =>
        {
            var assignment = await LoadAssignment(db, id, ct);
            if (assignment is null) return NotFound(Error("Không tìm thấy đơn sửa chữa."));
            var orders = OpenOrders(assignment);
            var now = DateTime.UtcNow;
            var wasUnassigned = assignment.UnassignedAt.HasValue;
            if (orders.Count == 0 || assignment.Deadline > now)
                return Conflict(Error("Chỉ có thể xử lý đơn sửa chữa đang quá hạn."));
            if (wasUnassigned && input.Action != "reassign")
                return Conflict(Error("Đơn sửa chữa đang chờ phân công KTV."));
            if (input.Action is "extend" or "cancel" && assignment.OverdueRequestedAt == null)
                return Conflict(Error("KTV chưa gửi lý do quá hạn."));

            var newDeadline = input.Deadline?.UtcDateTime;
            if (input.Action is "extend" or "reassign" && (newDeadline is null || newDeadline <= now))
                return BadRequest(Error("Hạn mới phải sau thời điểm hiện tại."));
            if (input.Action == "reassign" && (input.TechnicianId is not long newTechnician
                || (!wasUnassigned && orders.Any(o => o.TechnicianId == newTechnician))
                || !await IsActiveTechnician(db, newTechnician, ct)))
                return BadRequest(Error(wasUnassigned ? "Vui lòng chọn kỹ thuật viên đang hoạt động." : "Vui lòng chọn kỹ thuật viên khác đang hoạt động."));

            if (input.Action == "cancel")
            {
                var orderIds = orders.Select(o => o.RepairOrderId).ToList();
                if (await db.RepairMaterialAllocations.AnyAsync(a => orderIds.Contains(a.RepairPart.RepairDetail.RepairOrderId)
                    && a.UsedQuantity == null, ct))
                    return Conflict(Error("Cần chốt linh kiện thực dùng và hoàn trả linh kiện dư trước khi hủy đơn."));

                // Reuse the repair cancellation path so held locations and inventory are released.
                var repository = new PianoBeauty.Infrastructure.Persistence.Repositories.RepairOrderRepository(db, _actor);
                foreach (var order in orders)
                {
                    order.Status = "CANCELLED";
                    await repository.UpdateAsync(order, ct);
                    RecordDeadlineEvent(db, order, actorId, now, "RepairDeadlineCancelled", assignment.OverdueReason!);
                }
            }
            else if (input.Action == "unassign")
            {
                assignment.UnassignedAt = now;
                var names = await TechnicianNames(db, orders, ct);
                var note = $"Thu hồi phân công của {string.Join(", ", names.Values.Distinct())}.";
                foreach (var order in orders)
                {
                    order.UpdatedAt = now;
                    RecordDeadlineEvent(db, order, actorId, now, "RepairDeadlineUnassigned", note, names[order.TechnicianId]);
                }
            }
            else
            {
                var oldDeadline = assignment.Deadline;
                assignment.Deadline = newDeadline!.Value;
                assignment.UnassignedAt = null;
                var reassign = input.Action == "reassign";
                var oldNames = reassign ? await TechnicianNames(db, orders, ct) : [];
                var details = $"Hạn cũ {VietnamTime(oldDeadline)} → hạn mới {VietnamTime(newDeadline.Value)}.";
                var eventAction = "RepairDeadlineExtended";
                if (reassign)
                {
                    eventAction = wasUnassigned ? "RepairDeadlineAssigned" : "RepairDeadlineReassigned";
                    var technicianName = await TechnicianName(db, input.TechnicianId!.Value, ct);
                    if (!wasUnassigned) details += $" KTV trước đó: {string.Join(", ", oldNames.Values.Distinct())}.";
                    details += $" KTV tiếp nhận: {technicianName}.";
                }
                foreach (var order in orders)
                {
                    var previousTechnician = oldNames.GetValueOrDefault(order.TechnicianId);
                    if (reassign) order.TechnicianId = input.TechnicianId!.Value;
                    order.UpdatedAt = now;
                    RecordDeadlineEvent(db, order, actorId, now, eventAction, details, previousTechnician);
                }
            }
            assignment.OverdueRequestedAt = null;
            assignment.OverdueRequestedBy = null;
            assignment.OverdueReason = null;
            await db.SaveChangesAsync(ct);
            return Ok(new { assignment.RepairAssignmentId, Deadline = DateTime.SpecifyKind(assignment.Deadline, DateTimeKind.Utc),
                IsUnassigned = assignment.UnassignedAt.HasValue });
        }, ct);
    }

    private static Task<RepairAssignment?> LoadAssignment(PianoBeautyDbContext db, long id, CancellationToken ct) =>
        db.Set<RepairAssignment>().Include(a => a.Items).ThenInclude(item => item.RepairOrder)
            .SingleOrDefaultAsync(a => a.RepairAssignmentId == id, ct);

    private static List<RepairOrder> OpenOrders(RepairAssignment assignment) => assignment.Items.Select(item => item.RepairOrder)
        .Where(order => !RepairOrder.ClosedStatuses.Contains(order.Status)).OrderBy(order => order.RepairOrderId).ToList();

    private static Task<bool> IsActiveTechnician(PianoBeautyDbContext db, long id, CancellationToken ct) =>
        db.Users.AnyAsync(u => u.UserId == id && u.IsActive && u.Role.RoleCode == "REPAIR_TECHNICIAN", ct);

    private static Task<string> TechnicianName(PianoBeautyDbContext db, long id, CancellationToken ct) =>
        db.Users.Where(u => u.UserId == id).Select(u => u.FullName ?? u.Username).SingleAsync(ct);

    private static Task<Dictionary<long, string>> TechnicianNames(PianoBeautyDbContext db, List<RepairOrder> orders, CancellationToken ct)
    {
        var ids = orders.Select(order => order.TechnicianId).Distinct().ToList();
        return db.Users.Where(u => ids.Contains(u.UserId)).ToDictionaryAsync(u => u.UserId, u => u.FullName ?? u.Username, ct);
    }

    private static string VietnamTime(DateTime utc) => $"{utc.AddHours(7):HH:mm dd/MM/yyyy}";

    private static void RecordDeadlineEvent(PianoBeautyDbContext db, RepairOrder order, long actor, DateTime at, string action, string note,
        string? previousTechnician = null) =>
        db.BusinessAuditEntries.Add(new BusinessAuditEntry
        {
            EntityType = "RepairOrder", EntityId = order.RepairOrderId, Action = action,
            BeforeValue = previousTechnician ?? "", AfterValue = note, PerformedBy = actor, OccurredAt = at
        });

    private async Task<IActionResult> WriteAssignment(PianoBeautyDbContext db, Func<Task<IActionResult>> write, CancellationToken ct)
    {
        return await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            db.ChangeTracker.Clear();
            await using var tx = db.Database.IsRelational() ? await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct) : null;
            var result = await write();
            if (tx != null && result is ObjectResult { StatusCode: >= 200 and < 300 }) await tx.CommitAsync(ct);
            return result;
        });
    }
}
