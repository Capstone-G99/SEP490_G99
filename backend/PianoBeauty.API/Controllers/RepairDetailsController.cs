using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.Repairs.Commands;
using PianoBeauty.Application.Features.Repairs.DTOs;
using PianoBeauty.Application.Features.Repairs.Queries;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/repair-details")]
[PermissionAuthorize(PermissionCodes.RepairRead)]
public sealed class RepairDetailsController : ControllerBase
{
    private readonly IMediator _mediator;

    public RepairDetailsController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<RepairDetailDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll(
        [FromQuery] long? repairOrderId = null,
        [FromQuery] string? status = null,
        CancellationToken cancellationToken = default)
    {
        var result = await _mediator.Send(
            new GetAllRepairDetailsQuery(repairOrderId, status),
            cancellationToken);

        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpGet("{id:long}")]
    [ProducesResponseType(typeof(RepairDetailDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetById(
        long id,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(
            new GetRepairDetailByIdQuery(id),
            cancellationToken);

        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPost]
    [PermissionAuthorize(PermissionCodes.RepairWrite)]
    [ProducesResponseType(typeof(RepairDetailDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> Create(
        [FromBody] CreateRepairDetailDto dto,
        CancellationToken cancellationToken)
    {
        if (User.IsInRole("REPAIR_TECHNICIAN"))
        {
            var access = await _mediator.Send(
                new GetRepairWriteAccessQuery(RepairTarget.Order, dto.RepairOrderId), cancellationToken);
            if (access == RepairWriteAccess.Forbidden)
            {
                return Forbid();
            }

            if (access == RepairWriteAccess.Overdue)
            {
                return Conflict(Error(RepairOrder.OverdueMessage));
            }
        }
        var result = await _mediator.Send(
            new CreateRepairDetailCommand(dto),
            cancellationToken);

        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPut("{id:long}")]
    [PermissionAuthorize(PermissionCodes.RepairWrite)]
    [ProducesResponseType(typeof(RepairDetailDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> Update(
        long id,
        [FromBody] UpdateRepairDetailDto dto,
        CancellationToken cancellationToken)
    {
        var blocked = await RepairAssignmentAccess.CheckWriteAsync(User, _mediator,
            RepairTarget.Detail, id, cancellationToken);
        if (blocked != null)
        {
            return blocked;
        }

        var result = await _mediator.Send(
            new UpdateRepairDetailCommand(id, dto),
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
        var blocked = await RepairAssignmentAccess.CheckWriteAsync(User, _mediator,
            RepairTarget.Detail, id, cancellationToken);
        if (blocked != null)
        {
            return blocked;
        }

        var result = await _mediator.Send(
            new DeleteRepairDetailCommand(id),
            cancellationToken);

        return result.IsSuccess
            ? NoContent()
            : StatusCode(result.StatusCode, Error(result.Error));
    }

    private static object Error(string? message)
    {
        return new
        {
            error = new
            {
                code = "REPAIR_DETAIL_ERROR",
                message
            }
        };
    }
}
