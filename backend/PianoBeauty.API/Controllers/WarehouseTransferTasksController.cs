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
    private IActionResult Error(int status, string message) => StatusCode(status, new { error = new { message } });

    [HttpGet]
    public Task<IActionResult> GetAll() => store.Access<IActionResult>(tasks => Task.FromResult<IActionResult>(
        Ok(tasks.Where(t => IsOwner || t.AssignedStaffId == actor.UserId).OrderByDescending(t => t.AssignedAt).ToList())));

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
                || tasks.Any(t => t.Status == "Pending" && t.ToLocationId == target.LocationId))
                return Error(409, "Ô đích đã có đàn hoặc đã được giao cho nhiệm vụ khác. Chọn ô trống khác.");
            var task = new WarehouseTransferTask
            {
                TaskId = "TASK-TF-" + Guid.NewGuid().ToString("N"), InstrumentId = instrument.InstrumentId,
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
        var staff = await db.Users.Include(u => u.Role).SingleAsync(u => u.UserId == actor.UserId, ct);
        if (!staff.IsActive || staff.Role.RoleCode is not ("WAREHOUSE_STAFF" or "STAFF")) return Forbid();
        if (task.Status == "Completed") return Ok(task);
        if (task.Status != "Pending") return Error(409, "Nhiệm vụ không còn chờ thực hiện.");
        var notes = "Hoàn thành task " + task.TaskId + ": " + input.Notes;
        if (notes.Length > 1000) return Error(400, "Ghi chú quá dài.");
        // Recover if a previous response/file write failed after the DB commit.
        var committed = await db.InventoryTransactions.AnyAsync(t => t.InstrumentId == task.InstrumentId
            && t.TransactionType == "TransferIn" && t.PerformedBy == actor.UserId && t.Notes != null && t.Notes.Contains(task.TaskId), ct);
        if (!committed)
        {
            var result = await mediator.Send(new TransferInventoryCommand(new TransferInventoryDto
            { InstrumentId = task.InstrumentId, ToLocationId = task.ToLocationId, Notes = notes }), ct);
            if (!result.IsSuccess) return Error(result.StatusCode, result.Error ?? "Không thể điều chuyển.");
        }
        task.Status = "Completed"; task.CompletedAt = DateTime.UtcNow;
        task.CompletedByStaffId = staff.UserId; task.CompletedBy = staff.FullName; task.CompletionNotes = input.Notes;
        return Ok(task);
    }, true);

    [HttpPost("{taskId}/cancel")]
    public Task<IActionResult> Cancel(string taskId, CancellationToken ct) => store.Access<IActionResult>(async tasks =>
    {
        if (!IsOwner) return Forbid();
        var task = tasks.SingleOrDefault(t => t.TaskId == taskId);
        if (task is null) return Error(404, "Không tìm thấy nhiệm vụ.");
        if (task.Status != "Pending") return Error(409, "Nhiệm vụ không còn chờ thực hiện.");
        var instrument = await db.Instruments.SingleAsync(i => i.InstrumentId == task.InstrumentId, ct);
        instrument.Status = task.PreviousStatus; instrument.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        task.Status = "Cancelled"; task.CancelledAt = DateTime.UtcNow; task.CancelledBy = User.Identity?.Name;
        return Ok(task);
    }, true);
}
