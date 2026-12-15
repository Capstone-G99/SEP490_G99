using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Inventory.Queries;
using PianoBeauty.API.Services;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/outbound-orders")]
[PermissionAuthorize(PermissionCodes.InventoryRead)]
public sealed class OutboundOrdersController : ControllerBase
{
    private readonly IMediator _mediator;
    private readonly PianoBeauty.Application.Common.Interfaces.IOutboundOrderRepository _orders;
    private readonly PianoBeauty.Application.Common.Interfaces.ICurrentUserService _actor;
    private readonly OutboundOrderSelectionService _selection;
    public OutboundOrdersController(IMediator mediator, PianoBeauty.Application.Common.Interfaces.IOutboundOrderRepository orders,
        PianoBeauty.Application.Common.Interfaces.ICurrentUserService actor, OutboundOrderSelectionService selection)
    { _mediator = mediator; _orders = orders; _actor = actor; _selection = selection; }

    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new GetOutboundOrdersQuery(), cancellationToken);
        if (!result.IsSuccess) return StatusCode(result.StatusCode, Error(result.Error));
        if (IsSale && !_actor.UserId.HasValue) return Forbid();
        return Ok(IsSale ? result.Data!.Where(order => order.CreatedBy == _actor.UserId).ToArray() : result.Data);
    }

    [HttpPost]
    [Microsoft.AspNetCore.Authorization.Authorize(Roles = "SALE_STAFF,SALE,BUSINESS_OWNER,OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,WAREHOUSE_STAFF,STAFF")]
    public async Task<IActionResult> Create([FromBody] CreateOutboundOrderDto dto, [FromQuery] Guid? selectionSession, CancellationToken cancellationToken)
    {
        var instrumentIds = dto.Items.Where(item => item.InstrumentId.HasValue)
            .Select(item => item.InstrumentId!.Value).ToArray();
        if (!await _selection.ValidateAsync(
                selectionSession, _actor.UserId, instrumentIds, cancellationToken))
            return Conflict(Error("Giữ chỗ đã hết hạn hoặc đàn đang được chọn trong đơn khác. Vui lòng bỏ chọn rồi chọn lại."));
        var result = await _mediator.Send(new CreateOutboundOrderCommand(dto), cancellationToken);
        if (result.IsSuccess)
            await _selection.ConsumeAsync(
                selectionSession, _actor.UserId, instrumentIds, cancellationToken);
        return result.IsSuccess ? StatusCode(201, result.Data) : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPost("selection/{session:guid}")]
    public async Task<IActionResult> RefreshSelection(Guid session, CancellationToken cancellationToken)
    {
        if (_actor.UserId is not long userId) return Unauthorized();
        return Ok(await _selection.RefreshAsync(userId, session, cancellationToken));
    }

    [HttpPut("selection/{session:guid}/{instrumentId:long}")]
    public async Task<IActionResult> HoldInstrument(Guid session, long instrumentId, CancellationToken cancellationToken)
    {
        if (_actor.UserId is not long userId) return Unauthorized();
        var result = await _selection.HoldAsync(userId, session, instrumentId, cancellationToken);
        return result.Success ? NoContent() : Conflict(Error(result.Error));
    }

    [HttpDelete("selection/{session:guid}")]
    [HttpDelete("selection/{session:guid}/{instrumentId:long}")]
    public async Task<IActionResult> ReleaseSelection(Guid session, long? instrumentId, CancellationToken cancellationToken)
    {
        if (_actor.UserId is not long userId) return Unauthorized();
        await _selection.ReleaseAsync(userId, session, instrumentId, cancellationToken);
        return NoContent();
    }

    [HttpGet("{id:long}")]
    public async Task<IActionResult> GetById(long id, CancellationToken cancellationToken)
    {
        if (IsSale && !await OwnsOrder(id, cancellationToken)) return Forbid();
        var result = await _mediator.Send(new GetOutboundOrderByIdQuery(id), cancellationToken);
        return result.IsSuccess ? Ok(result.Data) : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPut("{id:long}")]
    [Microsoft.AspNetCore.Authorization.Authorize(Roles = "BUSINESS_OWNER,OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,WAREHOUSE_STAFF,STAFF,REPAIR_TECHNICIAN,TECHNICIAN,SALE_STAFF,SALE")]
    public async Task<IActionResult> Update(long id, [FromBody] UpdateOutboundOrderDto dto, CancellationToken cancellationToken)
    {
        var status = dto.Status.Trim().ToUpperInvariant();
        var isOwner = User.IsInRole("BUSINESS_OWNER") || User.IsInRole("OWNER") || User.IsInRole("ADMIN");
        var isSale = User.IsInRole("SALE_STAFF") || User.IsInRole("SALE");
        var order = await _orders.GetByIdAsync(id, cancellationToken);
        if (order is null) return NotFound();

        if (status == "COMPLETED" && !isOwner) return Forbid();
        if (status == "CANCELLED" && !isOwner && !isSale) return Forbid();
        if (isSale)
        {
            // Sale may revise their own order until delivery starts. Status
            // changes caused by adding/removing instruments are decided by the
            // application handler from the authoritative current status.
            if (!_actor.UserId.HasValue || order.CreatedBy != _actor.UserId.Value) return Forbid();
            var editableStatuses = new[] { "PendingReview", "Assigned", "Picking", "Inspected", "PendingDispatch" };
            if (!editableStatuses.Contains(order.Status, StringComparer.OrdinalIgnoreCase)) return Forbid();

            // Sale may cancel their own order. For ordinary content edits, the
            // modal can hold a stale display status while Manager changes the
            // workflow, so preserve the authoritative server status.
            if (status != "CANCELLED") dto.Status = order.Status;
            dto.AssignedTo = null;
            dto.TechnicianId = null;
        }
        else if (!isOwner)
        {
            var isStaffOrTech = User.IsInRole("WAREHOUSE_STAFF") || User.IsInRole("STAFF")
                             || User.IsInRole("REPAIR_TECHNICIAN") || User.IsInRole("TECHNICIAN");
            if (!isStaffOrTech && order.AssignedTo != _actor.UserId) return Forbid();
            if (dto.InstrumentIds != null) return Forbid();
            if (order.Status == "Inspected" && status != "INSPECTED") return Forbid();
        }
        var result = await _mediator.Send(new UpdateOutboundOrderCommand(id, dto), cancellationToken);
        return result.IsSuccess ? Ok(result.Data) : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPost("{id:long}/swap")]
    [Microsoft.AspNetCore.Authorization.Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    public async Task<IActionResult> Swap(long id, [FromBody] SwapOutboundOrderItemDto dto, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new SwapOutboundOrderItemCommand(id, dto), cancellationToken);
        return result.IsSuccess ? Ok(result.Data) : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPost("{id:long}/confirm-restock")]
    [Microsoft.AspNetCore.Authorization.Authorize(Roles = "WAREHOUSE_STAFF,STAFF")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    public async Task<IActionResult> ConfirmRestock(long id, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new ConfirmOutboundRestockCommand(id), cancellationToken);
        return result.IsSuccess ? Ok(result.Data) : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPost("{id:long}/finalize")]
    [Microsoft.AspNetCore.Authorization.Authorize(Roles = "SALE_STAFF,SALE")]
    public async Task<IActionResult> Finalize(long id, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new FinalizeOrderHandoverCommand(id), cancellationToken);
        return result.IsSuccess ? Ok(new { success = true }) : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpDelete("{id:long}")]
    [Microsoft.AspNetCore.Authorization.Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    public async Task<IActionResult> Delete(long id, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new DeleteOutboundOrderCommand(id), cancellationToken);
        return result.IsSuccess ? NoContent() : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPost("{id:long}/cancel-missing")]
    [Microsoft.AspNetCore.Authorization.Authorize(Roles = "SALE_STAFF,SALE")]
    public async Task<IActionResult> CancelMissing(long id, [FromBody] CancelMissingRequest? input, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new CancelMissingOutboundOrderCommand(id, input?.Reason), cancellationToken);
        return result.IsSuccess ? NoContent() : StatusCode(result.StatusCode, Error(result.Error));
    }

    public record CancelMissingRequest(string? Reason);

    private static object Error(string? message) => new { error = new { code = "OUTBOUND_ORDER_ERROR", message } };
    private bool IsSale => User.IsInRole("SALE_STAFF") || User.IsInRole("SALE");
    private async Task<bool> OwnsOrder(long id, CancellationToken ct) => _actor.UserId is long userId
        && (await _orders.GetByIdAsync(id, ct))?.CreatedBy == userId;
}
