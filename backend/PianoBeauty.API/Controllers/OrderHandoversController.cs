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
using PianoBeauty.API.Services;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/order-handovers")]
[PermissionAuthorize(PermissionCodes.InventoryRead)]
public sealed class OrderHandoversController : ControllerBase
{
    private readonly IMediator _mediator;
    private readonly ICurrentUserService _currentUser;
    private readonly OutboundOrderSelectionService _selection;

    public OrderHandoversController(IMediator mediator, ICurrentUserService currentUser,
        OutboundOrderSelectionService selection)
    {
        _mediator = mediator;
        _currentUser = currentUser;
        _selection = selection;
    }

    [HttpPost("selection/{session:guid}")]
    public async Task<IActionResult> RefreshSelection(Guid session, CancellationToken ct)
    {
        if (_currentUser.UserId is not long userId) return Unauthorized();
        return Ok(await _selection.RefreshAsync(userId, session, ct));
    }

    [HttpPut("selection/{session:guid}/{instrumentId:long}")]
    public async Task<IActionResult> HoldInstrument(Guid session, long instrumentId, CancellationToken ct)
    {
        if (_currentUser.UserId is not long userId) return Unauthorized();
        var result = await _selection.HoldAsync(userId, session, instrumentId, ct);
        return result.Success ? NoContent() : Conflict(Error(result.Error));
    }

    [HttpDelete("selection/{session:guid}")]
    [HttpDelete("selection/{session:guid}/{instrumentId:long}")]
    public async Task<IActionResult> ReleaseSelection(Guid session, long? instrumentId, CancellationToken ct)
    {
        if (_currentUser.UserId is not long userId) return Unauthorized();
        await _selection.ReleaseAsync(userId, session, instrumentId, ct);
        return NoContent();
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] string? status,
        [FromQuery] string? search,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new GetOrderHandoversQuery(status, search), cancellationToken);
        return result.IsSuccess ? Ok(result.Data) : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpGet("{id:long}")]
    public async Task<IActionResult> GetById(long id, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new GetOrderHandoverByIdQuery(id), cancellationToken);
        return result.IsSuccess ? Ok(result.Data) : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateOrderHandoverDto dto, [FromQuery] Guid? selectionSession, CancellationToken cancellationToken)
    {
        var instrumentIds = dto.Items.Where(item => item.InstrumentId.HasValue)
            .Select(item => item.InstrumentId!.Value).Distinct().ToArray();
        if (!await _selection.ValidateAsync(selectionSession, _currentUser.UserId, instrumentIds, cancellationToken))
            return Conflict(Error("Giữ chỗ đã hết hạn hoặc đàn đang được chọn trong đơn khác. Vui lòng bỏ chọn rồi chọn lại."));
        var result = await _mediator.Send(new CreateOrderHandoverCommand(dto), cancellationToken);
        if (!result.IsSuccess) return StatusCode(result.StatusCode, Error(result.Error));
        await _selection.ConsumeAsync(selectionSession, _currentUser.UserId, instrumentIds, cancellationToken);
        return StatusCode(201, result.Data);
    }

    [HttpPut("{id:long}")]
    public async Task<IActionResult> Update(long id, [FromBody] UpdateOrderHandoverDto dto, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new UpdateOrderHandoverCommand(id, dto), cancellationToken);
        return result.IsSuccess ? Ok(result.Data) : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPost("{id:long}/cancel")]
    public async Task<IActionResult> Cancel(long id, [FromBody] CancelHandoverRequest? body, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new CancelOrderHandoverCommand(id, body?.Reason), cancellationToken);
        return result.IsSuccess ? Ok(new { success = true }) : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPost("{id:long}/finalize")]
    [Microsoft.AspNetCore.Authorization.Authorize(Roles = "SALE_STAFF,SALE")]
    public async Task<IActionResult> Finalize(long id, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new FinalizeOrderHandoverCommand(id), cancellationToken);
        return result.IsSuccess ? Ok(new { success = true }) : StatusCode(result.StatusCode, Error(result.Error));
    }

    private static object Error(string? message) => new { error = new { message } };

    public record CancelHandoverRequest(string? Reason);
}

