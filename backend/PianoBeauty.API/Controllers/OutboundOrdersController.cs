using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Inventory.Queries;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/outbound-orders")]
[PermissionAuthorize(PermissionCodes.InventoryRead)]
public sealed class OutboundOrdersController : ControllerBase
{
    private readonly IMediator _mediator;
    private readonly PianoBeauty.Application.Common.Interfaces.IOutboundOrderRepository _orders;
    private readonly PianoBeauty.Application.Common.Interfaces.ICurrentUserService _actor;
    public OutboundOrdersController(IMediator mediator, PianoBeauty.Application.Common.Interfaces.IOutboundOrderRepository orders,
        PianoBeauty.Application.Common.Interfaces.ICurrentUserService actor) { _mediator = mediator; _orders = orders; _actor = actor; }

    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new GetOutboundOrdersQuery(), cancellationToken);
        return result.IsSuccess ? Ok(result.Data) : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPost]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    public async Task<IActionResult> Create([FromBody] CreateOutboundOrderDto dto, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new CreateOutboundOrderCommand(dto), cancellationToken);
        if (!result.IsSuccess && result.StatusCode == 409 && result.Error?.StartsWith("FIFO:", StringComparison.Ordinal) == true)
            return Conflict(new { error = new { code = "FIFO_CONFIRMATION_REQUIRED", message = result.Error } });
        return result.IsSuccess ? StatusCode(201, result.Data) : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpGet("{id:long}")]
    public async Task<IActionResult> GetById(long id, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new GetOutboundOrderByIdQuery(id), cancellationToken);
        return result.IsSuccess ? Ok(result.Data) : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPut("{id:long}")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    public async Task<IActionResult> Update(long id, [FromBody] UpdateOutboundOrderDto dto, CancellationToken cancellationToken)
    {
        var status = dto.Status.Trim().ToUpperInvariant();
        if ((status is "COMPLETED" or "CANCELLED" || dto.InstrumentIds != null) && !User.IsInRole("BUSINESS_OWNER") && !User.IsInRole("ADMIN")) return Forbid();
        if (!User.IsInRole("BUSINESS_OWNER") && !User.IsInRole("ADMIN"))
        {
            var order = await _orders.GetByIdAsync(id, cancellationToken);
            if (order is null) return NotFound();
            var isStaffOrTech = User.IsInRole("WAREHOUSE_STAFF") || User.IsInRole("STAFF")
                             || User.IsInRole("REPAIR_TECHNICIAN") || User.IsInRole("TECHNICIAN");
            if (!isStaffOrTech && order.AssignedTo != _actor.UserId) return Forbid();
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

    [HttpDelete("{id:long}")]
    [Microsoft.AspNetCore.Authorization.Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    public async Task<IActionResult> Delete(long id, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new DeleteOutboundOrderCommand(id), cancellationToken);
        return result.IsSuccess ? NoContent() : StatusCode(result.StatusCode, Error(result.Error));
    }

    private static object Error(string? message) => new { error = new { code = "OUTBOUND_ORDER_ERROR", message } };
}
