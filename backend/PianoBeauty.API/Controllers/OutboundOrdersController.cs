using PianoBeauty.Application.Common.Interfaces;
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
    private readonly ISender _mediator;
    private readonly ICurrentUserService _actor;

    public OutboundOrdersController(ISender mediator, ICurrentUserService actor)
    {
        _mediator = mediator;
        _actor = actor;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new GetOutboundOrdersQuery(), cancellationToken);
        if (!result.IsSuccess)
        {
            return StatusCode(result.StatusCode, Error(result.Error));
        }

        if (IsSale() && !_actor.UserId.HasValue)
        {
            return Forbid();
        }

        return Ok(IsSale() ? result.Data!.Where(order => order.CreatedBy == _actor.UserId).ToArray() : result.Data);
    }

    [HttpPost]
    [Microsoft.AspNetCore.Authorization.Authorize(Roles = "SALE_STAFF,SALE,BUSINESS_OWNER,OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,WAREHOUSE_STAFF,STAFF")]
    public async Task<IActionResult> Create(
        [FromBody] CreateOutboundOrderDto dto,
        [FromQuery] Guid? selectionSession,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new CreateSelectedOutboundOrderCommand(dto, selectionSession), cancellationToken);
        return result.IsSuccess ? StatusCode(201, result.Data) : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPost("selection/{session:guid}")]
    public async Task<IActionResult> RefreshSelection(Guid session, CancellationToken cancellationToken)
    {
        if (_actor.UserId is not long userId)
        {
            return Unauthorized();
        }

        return Ok(await _mediator.Send(new RefreshSelectionCommand(userId, session), cancellationToken));
    }

    [HttpPut("selection/{session:guid}/{instrumentId:long}")]
    public async Task<IActionResult> HoldInstrument(Guid session, long instrumentId, CancellationToken cancellationToken)
    {
        if (_actor.UserId is not long userId)
        {
            return Unauthorized();
        }

        var result = await _mediator.Send(new HoldInstrumentCommand(userId, session, instrumentId), cancellationToken);
        return result.Success ? NoContent() : Conflict(Error(result.Error));
    }

    [HttpDelete("selection/{session:guid}")]
    [HttpDelete("selection/{session:guid}/{instrumentId:long}")]
    public async Task<IActionResult> ReleaseSelection(Guid session, long? instrumentId, CancellationToken cancellationToken)
    {
        if (_actor.UserId is not long userId)
        {
            return Unauthorized();
        }

        await _mediator.Send(new ReleaseSelectionCommand(userId, session, instrumentId), cancellationToken);
        return NoContent();
    }

    [HttpGet("{id:long}")]
    public async Task<IActionResult> GetById(long id, CancellationToken cancellationToken)
    {
        if (IsSale() && !await OwnsOrder(id, cancellationToken))
        {
            return Forbid();
        }

        var result = await _mediator.Send(new GetOutboundOrderByIdQuery(id), cancellationToken);
        return result.IsSuccess ? Ok(result.Data) : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPut("{id:long}")]
    [Microsoft.AspNetCore.Authorization.Authorize(Roles = "BUSINESS_OWNER,OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,WAREHOUSE_STAFF,STAFF,REPAIR_TECHNICIAN,TECHNICIAN,SALE_STAFF,SALE")]
    public async Task<IActionResult> Update(
        long id,
        [FromBody] UpdateOutboundOrderDto dto,
        CancellationToken cancellationToken)
    {
        var access = await _mediator.Send(new PrepareOutboundUpdateCommand(
            id,
            dto,
            User.IsInRole("BUSINESS_OWNER") || User.IsInRole("OWNER") || User.IsInRole("ADMIN"),
            IsSale(),
                User.IsInRole("WAREHOUSE_STAFF") || User.IsInRole("STAFF")
                || User.IsInRole("REPAIR_TECHNICIAN") || User.IsInRole("TECHNICIAN")), cancellationToken);
        if (access == OutboundUpdateAccess.Missing)
        {
            return NotFound();
        }

        if (access == OutboundUpdateAccess.Denied)
        {
            return Forbid();
        }

        var result = await _mediator.Send(new UpdateOutboundOrderCommand(id, dto), cancellationToken);
        return result.IsSuccess ? Ok(result.Data) : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPost("{id:long}/swap")]
    [Microsoft.AspNetCore.Authorization.Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    public async Task<IActionResult> Swap(
        long id,
        [FromBody] SwapOutboundOrderItemDto dto,
        CancellationToken cancellationToken)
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
        return result.IsSuccess ? Ok(new
        {
            success = true
        }) : StatusCode(result.StatusCode, Error(result.Error));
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
    public async Task<IActionResult> CancelMissing(
        long id,
        [FromBody] CancelMissingRequest? input,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new CancelMissingOutboundOrderCommand(id, input?.Reason), cancellationToken);
        return result.IsSuccess ? NoContent() : StatusCode(result.StatusCode, Error(result.Error));
    }

    public record CancelMissingRequest(string? Reason);

    private static object Error(string? message)
    {
        return new
        {
            error = new
            {
                code = "OUTBOUND_ORDER_ERROR",
                message
            }
        };
    }

    private bool IsSale()
    {
        return User.IsInRole("SALE_STAFF") || User.IsInRole("SALE");
    }

    private Task<bool> OwnsOrder(long id, CancellationToken cancellationToken)
    {
        return _mediator.Send(new OwnsOutboundOrderQuery(id), cancellationToken);
    }
}
