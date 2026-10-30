using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.Repairs.Commands;
using PianoBeauty.Application.Features.Repairs.DTOs;
using PianoBeauty.Application.Features.Repairs.Queries;
using PianoBeauty.API.Services;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/repair-orders")]
[PermissionAuthorize(PermissionCodes.RepairRead)]
public sealed class RepairOrdersController : ControllerBase
{
    private readonly IMediator _mediator;
    private readonly PianoBeauty.Application.Common.Interfaces.IRepairOrderRepository _orders;
    private readonly PianoBeauty.Application.Common.Interfaces.ICurrentUserService _actor;

    public RepairOrdersController(IMediator mediator, PianoBeauty.Application.Common.Interfaces.IRepairOrderRepository orders,
        PianoBeauty.Application.Common.Interfaces.ICurrentUserService actor)
    {
        _mediator = mediator;
        _orders = orders; _actor = actor;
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
            if (!_actor.UserId.HasValue || order?.TechnicianId != _actor.UserId.Value) return Forbid();
        }

        var result = await _mediator.Send(
            new GetRepairOrderByIdQuery(id),
            cancellationToken);

        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpGet("{id:long}/history")]
    [Microsoft.AspNetCore.Authorization.Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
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
            if (order?.TechnicianId != _actor.UserId || dto.TechnicianId != _actor.UserId) return Forbid();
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
        if (User.IsInRole("REPAIR_TECHNICIAN") && (await _orders.GetByIdAsync(id, cancellationToken))?.TechnicianId != _actor.UserId) return Forbid();
        var result = await _mediator.Send(
            new CompleteRepairCommand(id, dto),
            cancellationToken);

        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpDelete("{id:long}")]
    [PermissionAuthorize(PermissionCodes.RepairWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(
        long id,
        CancellationToken cancellationToken)
    {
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
