using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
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
[Route("api/v1/order-handovers")]
[PermissionAuthorize(PermissionCodes.InventoryRead)]
public sealed class OrderHandoversController : ControllerBase
{
    private readonly ISender _mediator;
    private readonly ICurrentUserService _currentUser;

    public OrderHandoversController(ISender mediator, ICurrentUserService actor)
    {
        _mediator = mediator;
        _currentUser = actor;
    }

    [HttpPost("selection/{session:guid}")]
    public async Task<IActionResult> RefreshSelection(Guid session, CancellationToken cancellationToken)
    {
        if (_currentUser.UserId is not long userId)
        {
            return Unauthorized();
        }

        return Ok(await _mediator.Send(new RefreshSelectionCommand(userId, session), cancellationToken));
    }

    [HttpPut("selection/{session:guid}/{instrumentId:long}")]
    public async Task<IActionResult> HoldInstrument(Guid session, long instrumentId, CancellationToken cancellationToken)
    {
        if (_currentUser.UserId is not long userId)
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
        if (_currentUser.UserId is not long userId)
        {
            return Unauthorized();
        }

        await _mediator.Send(new ReleaseSelectionCommand(userId, session, instrumentId), cancellationToken);
        return NoContent();
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] string? status,
        [FromQuery] string? search,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new GetOrderHandoversQuery(status, search), cancellationToken);
        if (!result.IsSuccess)
        {
            return StatusCode(result.StatusCode, Error(result.Error));
        }

        if (IsSale() && !_currentUser.UserId.HasValue)
        {
            return Forbid();
        }

        return Ok(IsSale() ? result.Data!
            .Where(order => order.SaleStaffId == _currentUser.UserId)
            .ToArray() : result.Data);
    }

    [HttpGet("{id:long}")]
    public async Task<IActionResult> GetById(long id, CancellationToken cancellationToken)
    {
        if (IsSale() && !await OwnsOrder(id, cancellationToken))
        {
            return Forbid();
        }

        var result = await _mediator.Send(new GetOrderHandoverByIdQuery(id), cancellationToken);
        return result.IsSuccess ? Ok(result.Data) : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPost]
    public async Task<IActionResult> Create(
        [FromBody] CreateOrderHandoverDto dto,
        [FromQuery] Guid? selectionSession,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new CreateSelectedHandoverCommand(dto, selectionSession), cancellationToken);
        return result.IsSuccess ? StatusCode(201, result.Data) : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPut("{id:long}")]
    public async Task<IActionResult> Update(
        long id,
        [FromBody] UpdateOrderHandoverDto dto,
        CancellationToken cancellationToken)
    {
        if (IsSale() && !await OwnsOrder(id, cancellationToken))
        {
            return Forbid();
        }

        var result = await _mediator.Send(new UpdateOrderHandoverCommand(id, dto), cancellationToken);
        return result.IsSuccess ? Ok(result.Data) : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPost("{id:long}/cancel")]
    public async Task<IActionResult> Cancel(
        long id,
        [FromBody] CancelHandoverRequest? body,
        CancellationToken cancellationToken)
    {
        if (IsSale() && !await OwnsOrder(id, cancellationToken))
        {
            return Forbid();
        }

        var result = await _mediator.Send(new CancelOrderHandoverCommand(id, body?.Reason), cancellationToken);
        return result.IsSuccess ? Ok(new
        {
            success = true
        }) : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPost("{id:long}/finalize")]
    [Microsoft.AspNetCore.Authorization.Authorize(Roles = "SALE_STAFF,SALE")]
    public async Task<IActionResult> Finalize(long id, CancellationToken cancellationToken)
    {
        if (IsSale() && !await OwnsOrder(id, cancellationToken))
        {
            return Forbid();
        }

        var result = await _mediator.Send(new FinalizeOrderHandoverCommand(id), cancellationToken);
        return result.IsSuccess ? Ok(new
        {
            success = true
        }) : StatusCode(result.StatusCode, Error(result.Error));
    }

    private static object Error(string? message)
    {
        return new
        {
            error = new
            {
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

    public record CancelHandoverRequest(string? Reason);
}
