using System.Threading.Tasks;
using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Application.Features.Receiving.Queries;

namespace PianoBeauty.API.Controllers;

/// <summary>
/// UC-58A — warehouse-placement tasks for the instrument receiving flow.
/// Route shapes follow <c>specs/api-contracts.md</c> §8.4b.
/// </summary>
[ApiController]
[Route("api/v1/receiving/placement-tasks")]
[PermissionAuthorize(PermissionCodes.InventoryRead)]
public sealed class WarehousePlacementTasksController : ControllerBase
{
    private const string ErrorCode = "PLACEMENT_TASK_ERROR";
    private readonly IMediator _mediator;

    public WarehousePlacementTasksController(IMediator mediator)
    {
        _mediator = mediator;
    }

    /// <summary>UC-58A — paged, filterable list of placement tasks.</summary>
    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<WarehousePlacementTaskSummaryDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetAll(
        [FromQuery] long? receivingRecordId = null,
        [FromQuery] long? assignedToUserId = null,
        [FromQuery] string? status = null,
        [FromQuery] string? search = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20)
    {
        var result = await _mediator.Send(new GetWarehousePlacementTasksQuery(
            receivingRecordId, assignedToUserId, status, search, page, pageSize));

        return result.IsSuccess
            ? Ok(result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    /// <summary>UC-58A — task header plus every placement item.</summary>
    [HttpGet("{id:long}")]
    [ProducesResponseType(typeof(WarehousePlacementTaskDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetById(long id)
    {
        var result = await _mediator.Send(new GetWarehousePlacementTaskByIdQuery(id));

        return result.IsSuccess
            ? Ok(result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    /// <summary>UC-58A — transitions <c>Assigned</c> → <c>InProgress</c>; repeated start is idempotent.</summary>
    [HttpPost("{id:long}/start")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(WarehousePlacementTaskDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Start(long id)
    {
        var result = await _mediator.Send(new StartWarehousePlacementTaskCommand(id));

        return result.IsSuccess
            ? Ok(result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    /// <summary>UC-58A — confirms one instrument was placed in its snapshotted target location.</summary>
    [HttpPut("{id:long}/items/{itemId:long}/complete")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(WarehousePlacementTaskDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> CompleteItem(
        long id,
        long itemId,
        [FromBody] CompleteWarehousePlacementTaskItemDto? dto)
    {
        var result = await _mediator.Send(new CompleteWarehousePlacementTaskItemCommand(
            id, itemId, dto?.Note));

        return result.IsSuccess
            ? Ok(result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    /// <summary>UC-58A — transitions <c>InProgress</c> → <c>Completed</c> when every item is confirmed.</summary>
    [HttpPost("{id:long}/complete")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(WarehousePlacementTaskDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Complete(long id)
    {
        var result = await _mediator.Send(new CompleteWarehousePlacementTaskCommand(id));

        return result.IsSuccess
            ? Ok(result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    private ActionResult Failure(int statusCode, string? message) =>
        StatusCode(statusCode, new { error = new { code = ErrorCode, message } });
}
