using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.Repairs.Commands;
using PianoBeauty.Application.Features.Repairs.DTOs;
using PianoBeauty.Application.Features.Repairs.Queries;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/repair-parts")]
[PermissionAuthorize(PermissionCodes.RepairRead)]
public sealed class RepairPartsController : ControllerBase
{
    private readonly IMediator _mediator;

    public RepairPartsController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<RepairPartDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll(
        [FromQuery] long? repairDetailId = null,
        [FromQuery] long? repairOrderId = null,
        [FromQuery] long? instrumentId = null,
        CancellationToken cancellationToken = default)
    {
        var result = await _mediator.Send(
            new GetAllRepairPartsQuery(repairDetailId, repairOrderId, instrumentId),
            cancellationToken);

        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpGet("{id:long}")]
    [ProducesResponseType(typeof(RepairPartDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetById(
        long id,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(
            new GetRepairPartByIdQuery(id),
            cancellationToken);

        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPost]
    [PermissionAuthorize(PermissionCodes.RepairWrite)]
    [ProducesResponseType(typeof(RepairPartDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> Create(
        [FromBody] CreateRepairPartDto dto,
        [FromServices] PianoBeautyDbContext db,
        [FromServices] ICurrentUserService actor,
        CancellationToken cancellationToken)
    {
        var blocked = await RepairAssignmentAccess.CheckWriteAsync(User, actor.UserId,
            db.RepairDetails.Where(detail => detail.RepairDetailId == dto.RepairDetailId).Select(detail => detail.RepairOrder), cancellationToken);
        if (blocked != null) return blocked;

        var result = await _mediator.Send(
            new CreateRepairPartCommand(dto),
            cancellationToken);

        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPut("{id:long}")]
    [PermissionAuthorize(PermissionCodes.RepairWrite)]
    [ProducesResponseType(typeof(RepairPartDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> Update(
        long id,
        [FromBody] UpdateRepairPartDto dto,
        [FromServices] PianoBeautyDbContext db,
        [FromServices] ICurrentUserService actor,
        CancellationToken cancellationToken)
    {
        var blocked = await RepairAssignmentAccess.CheckWriteAsync(User, actor.UserId,
            db.RepairParts.Where(part => part.RepairPartId == id).Select(part => part.RepairDetail.RepairOrder), cancellationToken);
        if (blocked != null) return blocked;

        var result = await _mediator.Send(
            new UpdateRepairPartCommand(id, dto),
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
        [FromServices] PianoBeautyDbContext db,
        [FromServices] ICurrentUserService actor,
        CancellationToken cancellationToken)
    {
        var blocked = await RepairAssignmentAccess.CheckWriteAsync(User, actor.UserId,
            db.RepairParts.Where(part => part.RepairPartId == id).Select(part => part.RepairDetail.RepairOrder), cancellationToken);
        if (blocked != null) return blocked;

        var result = await _mediator.Send(
            new DeleteRepairPartCommand(id),
            cancellationToken);

        return result.IsSuccess
            ? NoContent()
            : StatusCode(result.StatusCode, Error(result.Error));
    }

    private static object Error(string? message)
    {
        return new { error = new { code = "REPAIR_PART_ERROR", message } };
    }
}
