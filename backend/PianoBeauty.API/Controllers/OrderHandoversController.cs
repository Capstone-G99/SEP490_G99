using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using PianoBeauty.Application.Common.Interfaces;
using MediatR;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Inventory.Queries;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/order-handovers")]
[PermissionAuthorize(PermissionCodes.InventoryRead)]
public sealed class OrderHandoversController : ControllerBase
{
    private readonly IMediator _mediator;
    private readonly ICurrentUserService _currentUser;
    private readonly PianoBeautyDbContext _db;
    private static readonly SemaphoreSlim SelectionGate = new(1);
    private static readonly Dictionary<long, SelectionHold> Holds = new();
    private static readonly TimeSpan HoldDuration = TimeSpan.FromMinutes(1);

    public OrderHandoversController(IMediator mediator, ICurrentUserService currentUser, PianoBeautyDbContext db)
    {
        _mediator = mediator;
        _currentUser = currentUser;
        _db = db;
    }

    private sealed record SelectionHold(long UserId, Guid Session, DateTime ExpiresAt);

    private static void RemoveExpiredHolds(DateTime now)
    {
        foreach (var id in Holds.Where(pair => pair.Value.ExpiresAt <= now).Select(pair => pair.Key).ToArray())
            Holds.Remove(id);
    }

    [HttpPost("selection/{session:guid}")]
    public async Task<IActionResult> RefreshSelection(Guid session, CancellationToken ct)
    {
        if (_currentUser.UserId is not long userId) return Unauthorized();
        await SelectionGate.WaitAsync(ct);
        try
        {
            var now = DateTime.UtcNow;
            RemoveExpiredHolds(now);
            var ownedIds = Holds.Where(pair => pair.Value.UserId == userId && pair.Value.Session == session)
                .Select(pair => pair.Key).ToArray();
            foreach (var id in ownedIds) Holds[id] = new(userId, session, now + HoldDuration);
            return Ok(Holds.Keys.Except(ownedIds).ToArray());
        }
        finally { SelectionGate.Release(); }
    }

    [HttpPut("selection/{session:guid}/{instrumentId:long}")]
    public async Task<IActionResult> HoldInstrument(Guid session, long instrumentId, CancellationToken ct)
    {
        if (_currentUser.UserId is not long userId) return Unauthorized();
        await SelectionGate.WaitAsync(ct);
        try
        {
            var now = DateTime.UtcNow;
            RemoveExpiredHolds(now);
            if (Holds.TryGetValue(instrumentId, out var hold) && (hold.UserId != userId || hold.Session != session))
                return Conflict(Error("Đàn đang được chọn trong một đơn xuất hàng khác."));
            var status = await _db.Instruments.Where(item => item.InstrumentId == instrumentId)
                .Select(item => item.Status).SingleOrDefaultAsync(ct);
            if (status is null or "Reserved" or "Dispatching" or "Sold" or "Lost" or "Scrapped")
                return UnprocessableEntity(Error("Đàn không còn khả dụng để xuất kho."));
            Holds[instrumentId] = new(userId, session, now + HoldDuration);
            return NoContent();
        }
        finally { SelectionGate.Release(); }
    }

    [HttpDelete("selection/{session:guid}")]
    [HttpDelete("selection/{session:guid}/{instrumentId:long}")]
    public async Task<IActionResult> ReleaseSelection(Guid session, long? instrumentId, CancellationToken ct)
    {
        if (_currentUser.UserId is not long userId) return Unauthorized();
        await SelectionGate.WaitAsync(ct);
        try
        {
            foreach (var id in Holds.Where(pair => pair.Value.UserId == userId && pair.Value.Session == session
                && (!instrumentId.HasValue || pair.Key == instrumentId)).Select(pair => pair.Key).ToArray())
                Holds.Remove(id);
            return NoContent();
        }
        finally { SelectionGate.Release(); }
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
        await SelectionGate.WaitAsync(cancellationToken);
        try
        {
            RemoveExpiredHolds(DateTime.UtcNow);
            var instrumentIds = dto.Items.Where(item => item.InstrumentId.HasValue)
                .Select(item => item.InstrumentId!.Value).Distinct().ToArray();
            foreach (var id in instrumentIds)
            {
                var held = Holds.TryGetValue(id, out var hold);
                if ((held && (hold!.Session != selectionSession || hold.UserId != _currentUser.UserId))
                    || (!held && selectionSession.HasValue))
                    return Conflict(Error("Giữ chỗ đã hết hạn hoặc đàn đang được chọn trong đơn khác. Vui lòng bỏ chọn rồi chọn lại."));
            }
            var result = await _mediator.Send(new CreateOrderHandoverCommand(dto), cancellationToken);
            if (!result.IsSuccess) return StatusCode(result.StatusCode, Error(result.Error));
            foreach (var id in instrumentIds) Holds.Remove(id);
            return StatusCode(201, result.Data);
        }
        finally { SelectionGate.Release(); }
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

