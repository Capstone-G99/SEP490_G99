using System.Data;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.DTOs;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class RepairAssignmentRepository(PianoBeautyDbContext db, ICurrentUserService currentUser)
    : IRepairAssignmentRepository
{
    public async Task<Result<int>> CancelOwnerAssignmentAsync(
        long assignmentId,
        long? repairOrderId,
        string reason,
        CancellationToken ct)
    {
        if (currentUser.UserId is not long actorId)
        {
            return Result<int>.Failure("Chưa đăng nhập.", 401);
        }

        reason = reason?.Trim() ?? "";
        if (reason.Length is 0 or > 1000)
        {
            return Result<int>.Failure("Vui lòng nhập lý do hủy từ 1 đến 1000 ký tự.");
        }

        return await WriteAsync(async () =>
                {
                    var assignment = await LoadAssignment(assignmentId, ct);
                    if (assignment is null)
                    {
                        return Result<int>.Failure("Không tìm thấy đơn sửa chữa.", 404);
                    }

                    var all = assignment.Items.Select(i => i.RepairOrder).ToList();
                    var ids = all.Select(o => o.RepairOrderId).ToList();
                    if (await db.OutboundOrderItems.AnyAsync(i => i.RepairOrderId.HasValue && ids.Contains(i.RepairOrderId.Value), ct)
                        || all.Any(o => o.Notes?.Contains("[AFTER_SALES_RETURN:", StringComparison.Ordinal) == true))
                    {
                        return Result<int>.Failure("Không thể hủy phiếu sửa chữa liên quan đến đơn xuất tại đây.", 409);
                    }

                    if (repairOrderId.HasValue && all.All(o => o.RepairOrderId != repairOrderId))
                    {
                        return Result<int>.Failure("Nhạc cụ không thuộc phiếu sửa chữa này.", 404);
                    }

                    var selected = OpenOrders(assignment)
                        .Where(o => !repairOrderId.HasValue || o.RepairOrderId == repairOrderId)
                        .ToList();
                    if (selected.Count == 0)
                    {
                        return Result<int>.Failure("Không còn nhạc cụ đang sửa để hủy.", 409);
                    }

                    if (selected.Any(o => o.Status != "PENDING"))
                    {
                        return Result<int>.Failure("Chỉ được hủy nhạc cụ đang chờ kiểm định.", 409);
                    }

                    var selectedIds = selected.Select(o => o.RepairOrderId).ToList();
                    if (await db.RepairMaterialAllocations.AnyAsync(a => selectedIds.Contains(a.RepairPart.RepairDetail.RepairOrderId) && a.UsedQuantity == null, ct))
                    {
                        return Result<int>.Failure("Cần chốt linh kiện thực dùng và hoàn trả linh kiện dư trước khi hủy.", 409);
                    }

                    var repository = new RepairOrderRepository(db, currentUser);
                    foreach (var order in selected)
                    {
                        order.Status = "CANCELLED";
                        await repository.UpdateAsync(order, ct);
                        RecordDeadlineEvent(order, actorId, DateTime.UtcNow, "RepairDeadlineOwnerCancelled", reason);
                    }
                    await db.SaveChangesAsync(ct);
                    return Result<int>.Success(selected.Count);
                }, ct);
    }
    public async Task<Result<RepairAssignmentCreatedDto>> CreateAssignmentAsync(
        RepairAssignmentDto input, CancellationToken cancellationToken)
    {
        if (currentUser.UserId is null)
        {
            return Result<RepairAssignmentCreatedDto>.Failure("Chưa đăng nhập.", 401);
        }

        if (input.InstrumentIds is not { Count: > 0 } || input.InstrumentIds.Any(id => id <= 0)
                    || input.InstrumentIds.Distinct().Count() != input.InstrumentIds.Count)
        {
            return Result<RepairAssignmentCreatedDto>.Failure("Vui lòng chọn danh sách nhạc cụ hợp lệ, không trùng lặp.");
        }

        if (input.Notes?.Length > 1000)
        {
            return Result<RepairAssignmentCreatedDto>.Failure("Ghi chú không được vượt quá 1000 ký tự.");
        }

        return await WriteAsync(async () =>
        {
            var now = DateTime.UtcNow;
            var instrumentIds = input.InstrumentIds.Distinct().ToList();
            var closedStatuses = RepairOrder.ClosedStatuses.ToList();
            if (input.Deadline.UtcDateTime <= now)
            {
                return Result<RepairAssignmentCreatedDto>.Failure("Hạn hoàn thành phải sau thời điểm hiện tại.");
            }

            if (!await IsActiveTechnician(input.TechnicianId, cancellationToken))
            {
                return Result<RepairAssignmentCreatedDto>.Failure("Vui lòng chọn kỹ thuật viên đang hoạt động.");
            }

            var instruments = await db.Instruments
                .Where(i => instrumentIds.Contains(i.InstrumentId))
                .ToListAsync(cancellationToken);
            if (instruments.Count != instrumentIds.Count)
            {
                return Result<RepairAssignmentCreatedDto>.Failure("Có nhạc cụ đã bị xóa. Vui lòng tải lại danh sách.");
            }

            if (instruments.Any(i => (i.Status ?? string.Empty).ToUpperInvariant() is "SOLD" or "SCRAPPED" or "LOST" or "RESERVED" or "PENDINGDISPOSAL"
                                or "PENDINGDISPOSALTRANSFER" or "PENDINGINSPECTION" or "DISPATCHING" or "UNDER-REPAIR"
                                || InventoryLifecycle.NormalizeCondition(i.Condition) == "Unrepairable")
                            || await db.RepairOrders.AnyAsync(o => instrumentIds.Contains(o.InstrumentId) && !closedStatuses.Contains(o.Status), cancellationToken))
            {
                return Result<RepairAssignmentCreatedDto>.Failure("Có nhạc cụ không còn đủ điều kiện hoặc đã có đơn sửa chữa đang xử lý.", 409);
            }

            var assignment = new RepairAssignment { Deadline = input.Deadline.UtcDateTime };
            foreach (var instrument in instruments)
            {
                assignment.Items.Add(new RepairAssignmentItem
                {
                    RepairOrder = new RepairOrder
                    {
                        InstrumentId = instrument.InstrumentId,
                        TechnicianId = input.TechnicianId,
                        Status = "PENDING",
                        Notes = input.Notes?.Trim(),
                        CreatedAt = now,
                        UpdatedAt = now
                    }
                });
                instrument.Status = "Under-repair";
                instrument.UpdatedAt = now;
            }
            db.Set<RepairAssignment>().Add(assignment);
            await db.SaveChangesAsync(cancellationToken);
            var technicianName = await TechnicianName(input.TechnicianId, cancellationToken);
            foreach (var item in assignment.Items)
            {
                RecordDeadlineEvent(
                    item.RepairOrder,
                    currentUser.UserId.Value,
                    now,
                    "RepairDeadlineCreated",
                                $"KTV phụ trách: {technicianName}. Hạn hoàn thành: {VietnamTime(assignment.Deadline)}.");
            }

            await db.SaveChangesAsync(cancellationToken);
            return Result<RepairAssignmentCreatedDto>.Success(new(
                assignment.RepairAssignmentId,
                    assignment.Deadline,
                assignment.Items.Select(item => item.RepairOrderId).Order().ToArray()), 201);
        }, cancellationToken);
    }

    public async Task<Result<RepairOverdueRequestedDto>> RequestOverdueAsync(
        long repairAssignmentId,
            RepairOverdueRequestDto input,
            CancellationToken cancellationToken)
    {
        if (currentUser.UserId is not long actorId)
        {
            return Result<RepairOverdueRequestedDto>.Failure("Chưa đăng nhập.", 401);
        }

        var reason = input.Reason?.Trim();
        if (string.IsNullOrWhiteSpace(reason) || reason.Length > 1000)
        {
            return Result<RepairOverdueRequestedDto>.Failure("Vui lòng nhập lý do quá hạn từ 1 đến 1000 ký tự.");
        }

        return await WriteAsync(async () =>
        {
            var assignment = await LoadAssignment(repairAssignmentId, cancellationToken);
            if (assignment is null)
            {
                return Result<RepairOverdueRequestedDto>.Failure("Không tìm thấy đơn sửa chữa.", 404);
            }

            var orders = OpenOrders(assignment);
            if (!orders.Any(o => o.IsAssignedTo(actorId)))
            {
                return Result<RepairOverdueRequestedDto>.Failure("Bạn không được phép xử lý phân công này.", 403);
            }

            var now = DateTime.UtcNow;
            if (assignment.Deadline > now)
            {
                return Result<RepairOverdueRequestedDto>.Failure("Đơn sửa chữa chưa quá hạn.", 409);
            }

            if (assignment.OverdueRequestedAt.HasValue)
            {
                return Result<RepairOverdueRequestedDto>.Failure("Lý do quá hạn đã được gửi và đang chờ Owner xử lý.", 409);
            }

            assignment.OverdueReason = reason;
            assignment.OverdueRequestedAt = now;
            assignment.OverdueRequestedBy = actorId;
            foreach (var order in orders)
            {
                RecordDeadlineEvent(order, actorId, now, "RepairDeadlineRequested", reason);
            }

            await db.SaveChangesAsync(cancellationToken);
            return Result<RepairOverdueRequestedDto>.Success(new(assignment.OverdueRequestedAt));
        }, cancellationToken);
    }

    public async Task<Result<RepairOverdueResolutionDto>> ResolveOverdueAsync(
        long repairAssignmentId,
            ResolveRepairOverdueDto input,
            CancellationToken cancellationToken)
    {
        if (currentUser.UserId is not long actorId)
        {
            return Result<RepairOverdueResolutionDto>.Failure("Chưa đăng nhập.", 401);
        }

        if (input.Action is not ("extend" or "cancel" or "reassign" or "unassign"))
        {
            return Result<RepairOverdueResolutionDto>.Failure("Chọn cách xử lý quá hạn hợp lệ.");
        }

        return await WriteAsync(async () =>
        {
            var assignment = await LoadAssignment(repairAssignmentId, cancellationToken);
            if (assignment is null)
            {
                return Result<RepairOverdueResolutionDto>.Failure("Không tìm thấy đơn sửa chữa.", 404);
            }

            var orders = OpenOrders(assignment);
            var now = DateTime.UtcNow;
            var wasUnassigned = assignment.UnassignedAt.HasValue;
            if (orders.Count == 0 || assignment.Deadline > now)
            {
                return Result<RepairOverdueResolutionDto>.Failure("Chỉ có thể xử lý đơn sửa chữa đang quá hạn.", 409);
            }

            if (wasUnassigned && input.Action != "reassign")
            {
                return Result<RepairOverdueResolutionDto>.Failure("Đơn sửa chữa đang chờ phân công KTV.", 409);
            }

            if (input.Action is "extend" or "cancel" && assignment.OverdueRequestedAt == null)
            {
                return Result<RepairOverdueResolutionDto>.Failure("KTV chưa gửi lý do quá hạn.", 409);
            }

            var newDeadline = input.Deadline?.UtcDateTime;
            if (input.Action is "extend" or "reassign" && (newDeadline is null || newDeadline <= now))
            {
                return Result<RepairOverdueResolutionDto>.Failure("Hạn mới phải sau thời điểm hiện tại.");
            }

            if (input.Action == "reassign" && (input.TechnicianId is not long newTechnician
                            || (!wasUnassigned && orders.Any(o => o.TechnicianId == newTechnician))
                            || !await IsActiveTechnician(newTechnician, cancellationToken)))
            {
                return Result<RepairOverdueResolutionDto>.Failure(wasUnassigned
                                ? "Vui lòng chọn kỹ thuật viên đang hoạt động."
                                : "Vui lòng chọn kỹ thuật viên khác đang hoạt động.");
            }

            if (input.Action == "cancel")
            {
                if (orders.Any(o => o.Status != "PENDING"))
                {
                    return Result<RepairOverdueResolutionDto>.Failure("Chỉ được hủy nhạc cụ đang chờ kiểm định.", 409);
                }

                var orderIds = orders.Select(o => o.RepairOrderId).ToList();
                if (await db.RepairMaterialAllocations.AnyAsync(a => orderIds.Contains(a.RepairPart.RepairDetail.RepairOrderId)
                    && a.UsedQuantity == null, cancellationToken))
                {
                    return Result<RepairOverdueResolutionDto>.Failure("Cần chốt linh kiện thực dùng và hoàn trả linh kiện dư trước khi hủy đơn.", 409);
                }

                var repository = new RepairOrderRepository(db, currentUser);
                foreach (var order in orders)
                {
                    order.Status = "CANCELLED";
                    await repository.UpdateAsync(order, cancellationToken);
                    RecordDeadlineEvent(order, actorId, now, "RepairDeadlineCancelled", assignment.OverdueReason!);
                }
            }
            else if (input.Action == "unassign")
            {
                assignment.UnassignedAt = now;
                var names = await TechnicianNames(orders, cancellationToken);
                var note = $"Thu hồi phân công của {string.Join(", ", names.Values.Distinct())}.";
                foreach (var order in orders)
                {
                    order.UpdatedAt = now;
                    RecordDeadlineEvent(order, actorId, now, "RepairDeadlineUnassigned", note, names[order.TechnicianId]);
                }
            }
            else
            {
                var oldDeadline = assignment.Deadline;
                assignment.Deadline = newDeadline!.Value;
                assignment.UnassignedAt = null;
                var reassign = input.Action == "reassign";
                var oldNames = reassign ? await TechnicianNames(orders, cancellationToken) : [];
                var details = $"Hạn cũ {VietnamTime(oldDeadline)} → hạn mới {VietnamTime(newDeadline.Value)}.";
                var eventAction = "RepairDeadlineExtended";
                if (reassign)
                {
                    eventAction = wasUnassigned ? "RepairDeadlineAssigned" : "RepairDeadlineReassigned";
                    var technicianName = await TechnicianName(input.TechnicianId!.Value, cancellationToken);
                    if (!wasUnassigned)
                    {
                        details += $" KTV trước đó: {string.Join(", ", oldNames.Values.Distinct())}.";
                    }

                    details += $" KTV tiếp nhận: {technicianName}.";
                }
                foreach (var order in orders)
                {
                    var previousTechnician = oldNames.GetValueOrDefault(order.TechnicianId);
                    if (reassign)
                    {
                        order.TechnicianId = input.TechnicianId!.Value;
                    }

                    order.UpdatedAt = now;
                    RecordDeadlineEvent(order, actorId, now, eventAction, details, previousTechnician);
                }
            }
            assignment.OverdueRequestedAt = null;
            assignment.OverdueRequestedBy = null;
            assignment.OverdueReason = null;
            await db.SaveChangesAsync(cancellationToken);
            return Result<RepairOverdueResolutionDto>.Success(new(
                assignment.RepairAssignmentId,
                DateTime.SpecifyKind(assignment.Deadline, DateTimeKind.Utc),
                assignment.UnassignedAt.HasValue));
        }, cancellationToken);
    }

    private async Task<Result<T>> WriteAsync<T>(Func<Task<Result<T>>> write, CancellationToken cancellationToken)
    {
        return await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            db.ChangeTracker.Clear();
            await using var transaction = db.Database.IsRelational()
                ? await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken) : null;
            var result = await write();
            if (transaction != null && result.IsSuccess)
            {
                await transaction.CommitAsync(cancellationToken);
            }

            return result;
        });
    }

    private Task<RepairAssignment?> LoadAssignment(long id, CancellationToken ct)
    {
        return db
            .Set<RepairAssignment>()
            .Include(a => a.Items)
            .ThenInclude(item => item.RepairOrder)
            .SingleOrDefaultAsync(a => a.RepairAssignmentId == id, ct);
    }

    private static List<RepairOrder> OpenOrders(RepairAssignment assignment)
    {
        return assignment.Items
        .Select(item => item.RepairOrder)
            .Where(order => !RepairOrder.ClosedStatuses.Contains(order.Status))
        .OrderBy(order => order.RepairOrderId)
            .ToList();
    }

    private Task<bool> IsActiveTechnician(long id, CancellationToken ct)
    {
        return db.Users.AnyAsync(u => u.UserId == id && u.IsActive && u.Role.RoleCode == "REPAIR_TECHNICIAN", ct);
    }

    private Task<string> TechnicianName(long id, CancellationToken ct)
    {
        return db.Users
            .Where(u => u.UserId == id)
            .Select(u => u.FullName ?? u.Username)
            .SingleAsync(ct);
    }

    private Task<Dictionary<long, string>> TechnicianNames(List<RepairOrder> orders, CancellationToken ct)
    {
        var ids = orders.Select(order => order.TechnicianId).Distinct().ToList();
        return db.Users
            .Where(u => ids.Contains(u.UserId))
            .ToDictionaryAsync(u => u.UserId, u => u.FullName ?? u.Username, ct);
    }

    private static string VietnamTime(DateTime utc)
    {
        return $"{utc.AddHours(7):HH:mm dd/MM/yyyy}";
    }

    private void RecordDeadlineEvent(
        RepairOrder order,
        long actor,
        DateTime at,
        string action,
        string note,
        string? previousTechnician = null)
    {
        db.BusinessAuditEntries.Add(new BusinessAuditEntry
        {
            EntityType = "RepairOrder",
            EntityId = order.RepairOrderId,
            Action = action,
            BeforeValue = previousTechnician ?? "",
            AfterValue = note,
            PerformedBy = actor,
            OccurredAt = at
        });
    }
}
