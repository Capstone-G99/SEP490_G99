using System.Data;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.Repairs.Commands;
using PianoBeauty.Application.Features.Repairs.DTOs;
using PianoBeauty.Application.Features.Repairs.Queries;
using PianoBeauty.API.Services;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

using PianoBeauty.API.Controllers;

namespace PianoBeauty.API.Handlers;

public sealed partial class RepairOrdersApplicationHandler : ControllerBase
{
    private readonly IMediator _mediator;
    private readonly PianoBeauty.Application.Common.Interfaces.IRepairOrderRepository _orders;
    private readonly PianoBeauty.Application.Common.Interfaces.ICurrentUserService _actor;
    private readonly PianoBeautyDbContext _db;

    public RepairOrdersApplicationHandler(IMediator mediator, PianoBeauty.Application.Common.Interfaces.IRepairOrderRepository orders,
        PianoBeauty.Application.Common.Interfaces.ICurrentUserService actor, PianoBeautyDbContext db)
    {
        _mediator = mediator;
        _orders = orders; _actor = actor; _db = db;
    }

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<RepairOrderDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll(
        [FromQuery] long? instrumentId = null,
        [FromQuery] long? technicianId = null,
        [FromQuery] string? status = null,
        CancellationToken cancellationToken = default)
    {
        // A technician may only query repair orders assigned to their own account.
        // Do not rely on a client-provided technicianId because an omitted or
        // modified query parameter would otherwise expose every technician's work.
        if (User.IsInRole("REPAIR_TECHNICIAN"))
        {
            if (!_actor.UserId.HasValue) return Forbid();
            technicianId = _actor.UserId.Value;
        }

        var result = await _mediator.Send(
            new GetAllRepairOrdersQuery(instrumentId, technicianId, status),
            cancellationToken);

        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpGet("{id:long}")]
    [ProducesResponseType(typeof(RepairOrderDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetById(
        long id,
        CancellationToken cancellationToken)
    {
        if (User.IsInRole("REPAIR_TECHNICIAN"))
        {
            var order = await _orders.GetByIdAsync(id, cancellationToken);
            if (order?.IsAssignedTo(_actor.UserId) != true) return Forbid();
        }

        var result = await _mediator.Send(
            new GetRepairOrderByIdQuery(id),
            cancellationToken);

        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpGet("{id:long}/history")]
    [Authorize(Roles = "BUSINESS_OWNER,OWNER,ADMIN")]
    public async Task<IActionResult> GetHistory(long id, [FromServices] PianoBeautyDbContext db,
        CancellationToken cancellationToken)
    {
        var history = await new RepairHistoryReader(db).Read(id, cancellationToken);
        return history == null ? NotFound(Error("Không tìm thấy đơn sửa chữa.")) : Ok(history);
    }

    [HttpPost]
    [PermissionAuthorize(PermissionCodes.RepairWrite)]
    [ProducesResponseType(typeof(RepairOrderDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> Create(
        [FromBody] CreateRepairOrderDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(
            new CreateRepairOrderCommand(dto),
            cancellationToken);

        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPut("{id:long}")]
    [PermissionAuthorize(PermissionCodes.RepairWrite)]
    [ProducesResponseType(typeof(RepairOrderDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> Update(
        long id,
        [FromBody] UpdateRepairOrderDto dto,
        CancellationToken cancellationToken)
    {
        if (dto.Status.Trim().ToUpperInvariant() is "APPROVED" or "REJECTED" or "CANCELLED"
            && !User.IsInRole("BUSINESS_OWNER") && !User.IsInRole("ADMIN")) return Forbid();
        if (User.IsInRole("REPAIR_TECHNICIAN"))
        {
            var order = await _orders.GetByIdAsync(id, cancellationToken);
            if (order?.IsAssignedTo(_actor.UserId) != true || dto.TechnicianId != _actor.UserId) return Forbid();
            if (order!.IsOverdue(DateTime.UtcNow)) return Conflict(Error(RepairOrder.OverdueMessage));
        }
        var result = await _mediator.Send(
            new UpdateRepairOrderCommand(id, dto),
            cancellationToken);

        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPost("{id:long}/complete")]
    [PermissionAuthorize(PermissionCodes.RepairComplete)]
    [ProducesResponseType(typeof(RepairOrderDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> Complete(
        long id,
        [FromBody] CompleteRepairDto dto,
        CancellationToken cancellationToken)
    {
        if (User.IsInRole("REPAIR_TECHNICIAN"))
        {
            var order = await _orders.GetByIdAsync(id, cancellationToken);
            if (order?.IsAssignedTo(_actor.UserId) != true) return Forbid();
            if (order.IsOverdue(DateTime.UtcNow)) return Conflict(Error(RepairOrder.OverdueMessage));
        }
        var result = await _mediator.Send(
            new CompleteRepairCommand(id, dto),
            cancellationToken);

        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPost("{id:long}/repairable-report")]
    [Authorize(Roles = "REPAIR_TECHNICIAN,BUSINESS_OWNER,ADMIN")]
    [PermissionAuthorize(PermissionCodes.RepairWrite)]
    public async Task<IActionResult> SubmitRepairableReport(long id,
        [FromBody(EmptyBodyBehavior = Microsoft.AspNetCore.Mvc.ModelBinding.EmptyBodyBehavior.Allow)] RepairOrdersController.RepairableReportInput? input,
        [FromServices] PianoBeautyDbContext db, CancellationToken ct)
    {
        var description = input?.Description?.Trim();
        var notes = input?.Notes?.Trim();
        if (input != null && (string.IsNullOrEmpty(description) || description.Length > 4000 || notes?.Length > 1000
            || input.Items is null || input.Items.Any(item => item.SparePartId <= 0 || item.Quantity <= 0)))
            return BadRequest(Error("Nhập nội dung báo cáo hợp lệ và số lượng linh kiện nguyên dương."));

        return await db.Database.CreateExecutionStrategy().ExecuteAsync<IActionResult>(async () =>
        {
            db.ChangeTracker.Clear();
            await using var tx = db.Database.IsRelational()
                ? await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct) : null;
            var order = await db.RepairOrders.Include(o => o.AssignmentItem).ThenInclude(item => item!.Assignment)
                .SingleOrDefaultAsync(o => o.RepairOrderId == id, ct);
            if (order is null) return NotFound(Error("Không tìm thấy đơn sửa chữa."));
            if (User.IsInRole("REPAIR_TECHNICIAN") && !order.IsAssignedTo(_actor.UserId)) return Forbid();
            var now = DateTime.UtcNow;
            if (User.IsInRole("REPAIR_TECHNICIAN") && order.IsOverdue(now)) return Conflict(Error(RepairOrder.OverdueMessage));
            if (input == null)
            {
                var report = await db.RepairDetails.Where(d => d.RepairOrderId == id)
                    .OrderByDescending(d => d.RepairDetailId).FirstOrDefaultAsync(ct);
                if (order.Status != "PENDING_REVIEW" || report?.RepairType != "Báo cáo kiểm định" || report.Status != "PENDING_REVIEW")
                    return Conflict(Error("Đơn không có báo cáo có thể sửa chữa đang chờ chuyển bước."));
                report.RepairType = "REPAIRABLE";
                report.Status = "APPROVED";
                report.UpdatedAt = now;
            }
            else
            {
                if (order.Status != "INSPECTING") return Conflict(Error("Chỉ gửi báo cáo có thể sửa chữa khi đơn đang kiểm định."));
                var partIds = input.Items.Select(item => item.SparePartId).Distinct().ToList();
                var parts = partIds.Count == 0 ? new Dictionary<long, SparePart>()
                    : await db.SpareParts.AsNoTracking().Where(part => partIds.Contains(part.SparePartId))
                        .ToDictionaryAsync(part => part.SparePartId, ct);
                if (parts.Count != partIds.Count) return BadRequest(Error("Linh kiện được chọn không còn tồn tại."));

                var detail = new RepairDetail
                {
                    RepairOrderId = id, RepairType = "REPAIRABLE", Description = description!,
                    Notes = notes, Status = "APPROVED", CreatedAt = now, UpdatedAt = now
                };
                db.RepairDetails.Add(detail);
                foreach (var item in input.Items)
                {
                    var part = parts[item.SparePartId];
                    db.RepairParts.Add(new RepairPart
                    {
                        RepairDetail = detail, SparePartId = part.SparePartId, PartName = part.PartName,
                        Quantity = item.Quantity, UnitCost = part.UnitPrice,
                        TotalCost = RepairRules.CalculateRepairPartTotal(item.Quantity, part.UnitPrice),
                        CreatedAt = now, UpdatedAt = now
                    });
                }
            }
            order.Status = "APPROVED";
            order.IsMaterialsIssued = false;
            order.MaterialsIssuedBy = null;
            order.MaterialsIssuedAt = null;
            order.UpdatedAt = now;
            await db.SaveChangesAsync(ct);
            var latestDetail = await db.RepairDetails.Where(d => d.RepairOrderId == id && d.Status == "APPROVED")
                .OrderByDescending(d => d.RepairDetailId).Select(d => (long?)d.RepairDetailId).FirstOrDefaultAsync(ct);
            var plannedParts = await db.RepairParts.Where(p => p.RepairDetailId == latestDetail && p.SparePartId.HasValue)
                .ToListAsync(ct);
            foreach (var part in plannedParts)
                await WorkshopSparePartIssues.GetLineAsync(db, part, _actor.UserId, ct);
            await db.SaveChangesAsync(ct);
            if (tx != null) await tx.CommitAsync(ct);
            return Ok(new { order.Status, order.UpdatedAt });
        });
    }

    [HttpDelete("{id:long}")]
    [PermissionAuthorize(PermissionCodes.RepairWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(
        long id,
        CancellationToken cancellationToken)
    {
        if (User.IsInRole("REPAIR_TECHNICIAN"))
        {
            var order = await _orders.GetByIdAsync(id, cancellationToken);
            if (order?.IsAssignedTo(_actor.UserId) != true) return Forbid();
            if (order.IsOverdue(DateTime.UtcNow)) return Conflict(Error(RepairOrder.OverdueMessage));
        }

        var result = await _mediator.Send(
            new DeleteRepairOrderCommand(id),
            cancellationToken);

        return result.IsSuccess
            ? NoContent()
            : StatusCode(result.StatusCode, Error(result.Error));
    }

    private static object Error(string? message)
    {
        return new { error = new { code = "REPAIR_ORDER_ERROR", message } };
    }
}
