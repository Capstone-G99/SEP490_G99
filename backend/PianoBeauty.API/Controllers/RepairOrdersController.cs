using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.Repairs.Commands;
using PianoBeauty.Application.Features.Repairs.DTOs;
using PianoBeauty.Application.Features.Repairs.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/repair-orders")]
[PermissionAuthorize(PermissionCodes.RepairRead)]
public sealed class RepairOrdersController(
    ISender sender,
    ICurrentUserService currentUser) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<RepairOrderDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll(
        [FromQuery] long? instrumentId = null,
        [FromQuery] long? technicianId = null,
        [FromQuery] string? status = null,
            CancellationToken cancellationToken = default)
    {
        if (User.IsInRole("REPAIR_TECHNICIAN"))
        {
            if (!currentUser.UserId.HasValue)
            {
                return Forbid();
            }

            technicianId = currentUser.UserId.Value;
        }

        var result = await sender.Send(
            new GetAllRepairOrdersQuery(instrumentId, technicianId, status), cancellationToken);
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpGet("{id:long}")]
    [ProducesResponseType(typeof(RepairOrderDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetById(long id, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new GetRepairOrderByIdQuery(id), cancellationToken);
        if (result.IsSuccess && User.IsInRole("REPAIR_TECHNICIAN")
            && (result.Data is not { } order
                || order.TechnicianId != currentUser.UserId
                || order.IsUnassigned))
        {
            return Forbid();
        }

        return result.IsSuccess
                    ? Ok(result.Data)
                    : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpGet("{id:long}/history")]
    [Authorize(Roles = "BUSINESS_OWNER,OWNER,ADMIN")]
    public async Task<IActionResult> GetHistory(long id, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new GetRepairHistoryQuery(id), cancellationToken);
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPost]
    [PermissionAuthorize(PermissionCodes.RepairWrite)]
    [ProducesResponseType(typeof(RepairOrderDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> Create([FromBody] CreateRepairOrderDto dto, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new CreateRepairOrderCommand(dto), cancellationToken);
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
            && !User.IsInRole("BUSINESS_OWNER") && !User.IsInRole("ADMIN"))
        {
            return Forbid();
        }

        if (User.IsInRole("REPAIR_TECHNICIAN"))
        {
            var access = await sender.Send(new GetTechnicianAccessQuery(id), cancellationToken);
            if (!access.Assigned || dto.TechnicianId != currentUser.UserId)
            {
                return Forbid();
            }

            if (access.Overdue)
            {
                return Conflict(Error(RepairOrder.OverdueMessage));
            }
        }

        var result = await sender.Send(new UpdateRepairOrderCommand(id, dto), cancellationToken);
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
            var access = await sender.Send(new GetTechnicianAccessQuery(id), cancellationToken);
            if (!access.Assigned)
            {
                return Forbid();
            }

            if (access.Overdue)
            {
                return Conflict(Error(RepairOrder.OverdueMessage));
            }
        }

        var result = await sender.Send(new CompleteRepairCommand(id, dto), cancellationToken);
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPost("{id:long}/repairable-report")]
    [Authorize(Roles = "REPAIR_TECHNICIAN,BUSINESS_OWNER,ADMIN")]
    [PermissionAuthorize(PermissionCodes.RepairWrite)]
    public async Task<IActionResult> SubmitRepairableReport(
        long id,
        [FromBody(EmptyBodyBehavior = Microsoft.AspNetCore.Mvc.ModelBinding.EmptyBodyBehavior.Allow)] RepairableReportDto? input,
        CancellationToken cancellationToken)
    {
        var result = await sender.Send(new SubmitRepairableReportCommand(
            id, input, User.IsInRole("REPAIR_TECHNICIAN")), cancellationToken);
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpDelete("{id:long}")]
    [PermissionAuthorize(PermissionCodes.RepairWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(long id, CancellationToken cancellationToken)
    {
        if (User.IsInRole("REPAIR_TECHNICIAN"))
        {
            var access = await sender.Send(new GetTechnicianAccessQuery(id), cancellationToken);
            if (!access.Assigned)
            {
                return Forbid();
            }

            if (access.Overdue)
            {
                return Conflict(Error(RepairOrder.OverdueMessage));
            }
        }

        var result = await sender.Send(new DeleteRepairOrderCommand(id), cancellationToken);
        return result.IsSuccess ? NoContent() : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpGet("assignments/{id:long}/history")]
    [Authorize(Roles = "BUSINESS_OWNER,OWNER,ADMIN")]
    public async Task<IActionResult> GetAssignmentHistory(long id, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new GetRepairAssignmentHistoryQuery(id), cancellationToken);
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPost("assignments")]
    [Authorize(Roles = "BUSINESS_OWNER,OWNER")]
    [PermissionAuthorize(PermissionCodes.RepairWrite)]
    public async Task<IActionResult> CreateAssignment(RepairAssignmentDto input, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new CreateRepairAssignmentCommand(input), cancellationToken);
        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : result.StatusCode switch
            {
                401 => Unauthorized(Error(result.Error)),
                403 => Forbid(),
                404 => NotFound(Error(result.Error)),
                409 => Conflict(Error(result.Error)),
                _ => BadRequest(Error(result.Error))
            };
    }

    public sealed record CancelAssignmentInput(long? RepairOrderId, string Reason);

    [HttpPost("assignments/{id:long}/cancel")]
    [Authorize(Roles = "BUSINESS_OWNER,OWNER")]
    [PermissionAuthorize(PermissionCodes.RepairWrite)]
    public async Task<IActionResult> CancelAssignment(long id, CancelAssignmentInput input, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new CancelRepairAssignmentCommand(id, input.RepairOrderId, input.Reason), cancellationToken);
        return result.IsSuccess ? Ok(new
        {
            cancelledCount = result.Data
        }) : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPost("assignments/{id:long}/overdue-request")]
    [Authorize(Roles = "REPAIR_TECHNICIAN")]
    [PermissionAuthorize(PermissionCodes.RepairWrite)]
    public async Task<IActionResult> RequestOverdue(
        long id,
        RepairOverdueRequestDto input,
        CancellationToken cancellationToken)
    {
        var result = await sender.Send(new RequestRepairOverdueCommand(id, input), cancellationToken);
        return result.IsSuccess
            ? Ok(result.Data)
            : result.StatusCode switch
            {
                401 => Unauthorized(Error(result.Error)),
                403 => Forbid(),
                404 => NotFound(Error(result.Error)),
                409 => Conflict(Error(result.Error)),
                _ => BadRequest(Error(result.Error))
            };
    }

    [HttpPost("assignments/{id:long}/overdue-resolution")]
    [Authorize(Roles = "BUSINESS_OWNER,OWNER")]
    [PermissionAuthorize(PermissionCodes.RepairWrite)]
    public async Task<IActionResult> ResolveOverdue(
        long id,
        ResolveRepairOverdueDto input,
        CancellationToken cancellationToken)
    {
        var result = await sender.Send(new ResolveRepairOverdueCommand(id, input), cancellationToken);
        return result.IsSuccess
            ? Ok(result.Data)
            : result.StatusCode switch
            {
                401 => Unauthorized(Error(result.Error)),
                403 => Forbid(),
                404 => NotFound(Error(result.Error)),
                409 => Conflict(Error(result.Error)),
                _ => BadRequest(Error(result.Error))
            };
    }

    private static object Error(string? message)
    {
        return new
        {
            error = new
            {
                code = "REPAIR_ORDER_ERROR",
                message
            }
        };
    }
}
