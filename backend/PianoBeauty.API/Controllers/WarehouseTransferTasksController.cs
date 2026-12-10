using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Services;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/warehouse-transfer-tasks")]
[Authorize]
public sealed class WarehouseTransferTasksController(WarehouseTransferTaskStore store, PianoBeautyDbContext db,
    ICurrentUserService actor, IMediator mediator) : ControllerBase
{
    private bool IsOwner => User.IsInRole("BUSINESS_OWNER") || User.IsInRole("OWNER") || User.IsInRole("ADMIN");
    private bool CanArrange => IsOwner || User.IsInRole("MANAGER") || User.IsInRole("WAREHOUSE_MANAGER");
    private IActionResult Error(int status, string message) => StatusCode(status, new { error = new { message } });

    [HttpGet]
    public Task<IActionResult> GetAll(CancellationToken ct = default) => store.ReadAsync<IActionResult>(tasks => Task.FromResult<IActionResult>(
        Ok(tasks.Where(t => IsOwner || (CanArrange && t.Type == WarehouseTransferTask.ArrangementType)
            || t.AssignedStaffId == actor.UserId).OrderByDescending(t => t.AssignedAt).ToList())), ct);

    [HttpGet("arrangement/options")]
    public async Task<IActionResult> ArrangementOptions(CancellationToken ct)
    {
        if (!CanArrange) return Forbid();
        var staff = await db.Users.AsNoTracking().Where(user => user.IsActive
            && (user.Role.RoleCode == "WAREHOUSE_STAFF" || user.Role.RoleCode == "STAFF"))
            .OrderBy(user => user.FullName).ThenBy(user => user.UserId)
            .Select(user => new { user.UserId, user.FullName, user.Username }).ToListAsync(ct);
        var cells = await store.Access(tasks => WarehouseArrangement.ReadCells(db, tasks, null, ct), ct: ct);
        return Ok(new { staff, cells });
    }

    public record ArrangementAssignment(Guid RequestId, string Mode, long AssignedStaffId, DateTimeOffset Deadline,
        List<WarehouseArrangementRequestMove> Moves);

    [HttpPost("arrangement")]
    public Task<IActionResult> AssignArrangement(ArrangementAssignment input, CancellationToken ct)
    {
        if (!CanArrange || actor.UserId is null) return Task.FromResult<IActionResult>(Forbid());
        if (input.Mode is not ("MANUAL" or "SMART") || input.RequestId == Guid.Empty || input.Moves is not { Count: > 0 and <= 500 })
            return Task.FromResult(Error(400, "Phương án sắp xếp không hợp lệ."));

        return store.Access<IActionResult>(async tasks =>
        {
            var requestId = input.RequestId.ToString("N");
            var existing = tasks.Find(task => task.RequestId == requestId && task.AssignedById == actor.UserId);
            if (existing is not null)
            {
                var samePlan = existing.ArrangementMode == input.Mode && existing.AssignedStaffId == input.AssignedStaffId
                    && existing.Deadline == input.Deadline && existing.Moves.Select(move =>
                        new WarehouseArrangementRequestMove(move.InstrumentId, move.FromLocationId, move.ToLocationId)).SequenceEqual(input.Moves);
                return samePlan ? Ok(existing) : Error(409, "Mã yêu cầu đã được dùng cho phương án khác.");
            }
            if (input.Deadline <= DateTimeOffset.UtcNow) return Error(400, "Hạn hoàn thành phải ở trong tương lai.");

            var staff = await db.Users.AsNoTracking().Include(user => user.Role)
                .SingleOrDefaultAsync(user => user.UserId == input.AssignedStaffId, ct);
            if (staff is null || !staff.IsActive || staff.Role.RoleCode is not ("WAREHOUSE_STAFF" or "STAFF"))
                return Error(400, "Chọn nhân viên kho đang hoạt động.");
            var manager = await db.Users.AsNoTracking().SingleOrDefaultAsync(user => user.UserId == actor.UserId, ct);
            if (manager is null || !manager.IsActive) return Forbid();

            var moves = await WarehouseArrangement.Validate(db, tasks, input.Moves, input.Mode, ct);
            if (moves is null) return Error(409, "Phương án không còn hợp lệ hoặc có ô đã được giữ chỗ. Tải lại sơ đồ và xem trước lại.");

            var task = new WarehouseTransferTask
            {
                TaskId = PianoBeauty.Domain.BusinessDocumentCode.Create("TASK-WA"),
                RequestId = requestId,
                Type = WarehouseTransferTask.ArrangementType,
                TypeLabel = input.Mode == "SMART" ? "Sắp xếp kho thông minh" : "Sắp xếp kho thủ công",
                ArrangementMode = input.Mode,
                InstrumentName = $"{moves.Count} đàn",
                AssignedStaffId = staff.UserId,
                AssignedStaffName = staff.FullName,
                AssignedStaffUsername = staff.Username,
                AssignedById = manager.UserId,
                AssignedBy = manager.FullName,
                AssignedAt = DateTime.UtcNow,
                Deadline = input.Deadline.ToUniversalTime(),
                Moves = moves
            };
            tasks.Add(task);
            return Ok(task);
        }, save: true, atomic: true, ct: ct);
    }

    public record Assignment(long InstrumentId, long ToLocationId, long AssignedStaffId, string? Notes, string? TaskId = null);

    [HttpPost]
    public async Task<IActionResult> Assign(Assignment input, CancellationToken ct)
    {
        if (!IsOwner || actor.UserId is null) return Forbid();
        if (input.Notes?.Length > 1000) return Error(400, "Ghi chú quá dài.");
        var staff = await db.Users.Include(u => u.Role).SingleOrDefaultAsync(u => u.UserId == input.AssignedStaffId, ct);
        if (staff is null || !staff.IsActive || staff.Role.RoleCode is not ("WAREHOUSE_STAFF" or "STAFF"))
            return Error(400, "Nhân viên được giao không phải tài khoản kho đang hoạt động.");
        var instrument = await db.Instruments.Include(i => i.Model).ThenInclude(m => m.Brand)
            .Include(i => i.Location).SingleOrDefaultAsync(i => i.InstrumentId == input.InstrumentId, ct);
        var target = await db.WarehouseLocations.SingleOrDefaultAsync(l => l.LocationId == input.ToLocationId, ct);
        if (instrument is null || target is null) return Error(404, "Không tìm thấy đàn hoặc vị trí đích.");
        if (!target.IsActive || target.LocationType != "INSTRUMENT" || target.LocationId == instrument.LocationId)
            return Error(400, "Vị trí điều chuyển không hợp lệ.");
        if (instrument.Status is "Sold" or "Scrapped" or "Dispatching") return Error(409, "Đàn không thể điều chuyển ở trạng thái hiện tại.");
        return await store.Access<IActionResult>(async tasks =>
        {
            var existing = tasks.FirstOrDefault(t => t.InstrumentId == input.InstrumentId && t.Status == "Pending");
            if (existing is not null)
                return existing.AssignedStaffId == input.AssignedStaffId && existing.ToLocationId == input.ToLocationId
                    ? Ok(existing) : Error(409, "Đàn đã có nhiệm vụ điều chuyển đang chờ thực hiện.");
            var owner = await db.Users.SingleAsync(u => u.UserId == actor.UserId, ct);
            if (await InstrumentStorageAvailability.IsOccupied(db, target.LocationId, ct)
                || tasks.Any(t => t.Status == "Pending" && (t.ToLocationId == target.LocationId
                    || (t.Type == WarehouseTransferTask.ArrangementType && WarehouseArrangement.TaskCells(t)
                        .Any(id => id == target.LocationId || id == instrument.LocationId)))))
                return Error(409, "Ô đích đã có đàn hoặc đã được giao cho nhiệm vụ khác. Chọn ô trống khác.");
            var task = new WarehouseTransferTask
            {
                TaskId = PianoBeauty.Domain.BusinessDocumentCode.Create("TASK-TF"), InstrumentId = instrument.InstrumentId,
                InventoryNumber = instrument.InventoryNumber, SerialNumber = instrument.SerialNumber ?? "",
                InstrumentName = (instrument.Model?.Brand?.BrandName + " " + instrument.Model?.ModelName).Trim(),
                FromLocationId = instrument.LocationId, PreviousLocationId = instrument.LocationId,
                FromLocationLabel = instrument.Location?.LocationCode ?? "Chưa xác định",
                ToLocationId = target.LocationId, ToLocationCode = target.LocationCode,
                ToLocationLabel = target.Zone + " › " + target.Aisle + " › " + target.Rack + " (" + target.LocationCode + ")",
                AssignedStaffId = staff.UserId, AssignedStaffName = staff.FullName, AssignedStaffUsername = staff.Username,
                AssignedById = owner.UserId, AssignedBy = owner.FullName, AssignedAt = DateTime.UtcNow,
                PreviousStatus = instrument.Status == "PendingDisposalTransfer" ? "Out-for-repair" : instrument.Status,
                PreviousCondition = instrument.Condition, Notes = input.Notes ?? "Điều chuyển thanh lý"
            };
            instrument.Status = "PendingDisposalTransfer";
            instrument.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync(ct);
            tasks.Add(task);
            return Ok(task);
        }, true);
    }

    public record Completion(string? Notes);

    [HttpPost("{taskId}/complete")]
    public Task<IActionResult> Complete(string taskId, Completion input, CancellationToken ct) => store.Access<IActionResult>(async tasks =>
    {
        var task = tasks.SingleOrDefault(t => t.TaskId == taskId);
        if (task is null) return Error(404, "Không tìm thấy nhiệm vụ.");
        if (actor.UserId != task.AssignedStaffId) return Forbid();
        var staff = await db.Users.Include(u => u.Role).SingleOrDefaultAsync(u => u.UserId == actor.UserId, ct);
        if (staff is null || !staff.IsActive || staff.Role.RoleCode is not ("WAREHOUSE_STAFF" or "STAFF")) return Forbid();
        if (task.Status == "Completed") return Ok(task);
        if (task.Status != "Pending") return Error(409, "Nhiệm vụ không còn chờ thực hiện.");
        var notes = "Hoàn thành task " + task.TaskId + ": " + input.Notes;
        if (notes.Length > 1000) return Error(400, "Ghi chú quá dài.");
        if (task.Type == WarehouseTransferTask.ArrangementType)
        {
            var moves = task.Moves.Select(move => new WarehouseArrangementRequestMove(
                move.InstrumentId, move.FromLocationId, move.ToLocationId)).ToList();
            if (await WarehouseArrangement.Validate(db, tasks.Where(other => other.TaskId != taskId), moves,
                task.ArrangementMode ?? "MANUAL", ct) is null)
                return Error(409, "Sơ đồ kho đã thay đổi. Không cập nhật vị trí; liên hệ quản lý để lập lại phương án.");
            await WarehouseArrangement.Apply(db, task, staff.UserId, DateTime.UtcNow, ct);
        }
        else
        {
            // Handle a legacy task whose move was committed before its completion was saved.
            var committed = await db.InventoryTransactions.AnyAsync(t => t.InstrumentId == task.InstrumentId
                && t.TransactionType == "TransferIn" && t.PerformedBy == actor.UserId && t.Notes != null && t.Notes.Contains(task.TaskId), ct);
            if (!committed)
            {
                var result = await mediator.Send(new TransferInventoryCommand(new TransferInventoryDto
                { InstrumentId = task.InstrumentId, ToLocationId = task.ToLocationId, Notes = notes }), ct);
                if (!result.IsSuccess) return Error(result.StatusCode, result.Error ?? "Không thể điều chuyển.");
            }
        }
        task.Status = "Completed"; task.CompletedAt = DateTime.UtcNow;
        task.CompletedByStaffId = staff.UserId; task.CompletedBy = staff.FullName; task.CompletionNotes = input.Notes;
        return Ok(task);
    }, save: true, atomic: true, ct: ct);

    [HttpPost("{taskId}/cancel")]
    public Task<IActionResult> Cancel(string taskId, CancellationToken ct) => store.Access<IActionResult>(async tasks =>
    {
        var task = tasks.SingleOrDefault(t => t.TaskId == taskId);
        if (!(IsOwner || (CanArrange && task?.Type == WarehouseTransferTask.ArrangementType))) return Forbid();
        if (task is null) return Error(404, "Không tìm thấy nhiệm vụ.");
        if (task.Status != "Pending") return Error(409, "Nhiệm vụ không còn chờ thực hiện.");
        if (task.Type != WarehouseTransferTask.ArrangementType)
        {
            var instrument = await db.Instruments.SingleAsync(i => i.InstrumentId == task.InstrumentId, ct);
            instrument.Status = task.PreviousStatus; instrument.UpdatedAt = DateTime.UtcNow;
            await db.SaveChangesAsync(ct);
        }
        task.Status = "Cancelled"; task.CancelledAt = DateTime.UtcNow; task.CancelledBy = User.Identity?.Name;
        return Ok(task);
    }, true);
}
