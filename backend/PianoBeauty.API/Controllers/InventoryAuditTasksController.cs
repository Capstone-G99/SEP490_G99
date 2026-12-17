using System.Text.Json.Nodes;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Inventory.Queries;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/inventory-audit-tasks")]
[Authorize]
public sealed class InventoryAuditTasksController(ISender sender) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken = default)
    {
        var query = new GetInventoryAuditTasksQuery(GetActor());
        var result = await sender.Send(query, cancellationToken);
        return MapResponse(result);
    }

    [HttpPost]
    public async Task<IActionResult> Create(JsonObject input, CancellationToken cancellationToken)
    {
        var command = new CreateInventoryAuditTaskCommand(input, GetActor());
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpPost("import")]
    public async Task<IActionResult> Import(
        InventoryAuditLegacyDataDto input,
        CancellationToken cancellationToken)
    {
        var command = new ImportInventoryAuditTasksCommand(input, GetActor());
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpPost("{taskId}/extension-request")]
    public async Task<IActionResult> RequestExtension(
        string taskId,
        JsonObject input,
        CancellationToken cancellationToken = default)
    {
        var command = new RequestInventoryAuditExtensionCommand(taskId, input, GetActor());
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpPost("{taskId}/extension-request/reject")]
    public async Task<IActionResult> RejectExtension(string taskId, CancellationToken cancellationToken = default)
    {
        var command = new RejectInventoryAuditExtensionCommand(taskId, GetActor());
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpPatch("{taskId}")]
    public async Task<IActionResult> Update(
        string taskId,
        JsonObject updates,
        CancellationToken cancellationToken = default)
    {
        var command = new UpdateInventoryAuditTaskCommand(taskId, updates, GetActor());
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpPost("{taskId}/report")]
    public async Task<IActionResult> Submit(
        string taskId,
        JsonObject input,
        CancellationToken cancellationToken = default)
    {
        var command = new SubmitInventoryAuditReportCommand(taskId, input, GetActor());
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpGet("{taskId}/items/{itemKey}/history")]
    public async Task<IActionResult> ItemHistory(
        string taskId,
        string itemKey,
        CancellationToken cancellationToken)
    {
        var query = new GetInventoryAuditItemHistoryQuery(taskId, itemKey, GetActor());
        var result = await sender.Send(query, cancellationToken);
        return MapResponse(result);
    }

    [HttpDelete("{taskId}")]
    public async Task<IActionResult> Delete(string taskId, CancellationToken cancellationToken = default)
    {
        var command = new DeleteInventoryAuditTaskCommand(taskId, GetActor());
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    private InventoryAuditActorDto GetActor()
    {
        return new(
            User.IsInRole("BUSINESS_OWNER") || User.IsInRole("OWNER") || User.IsInRole("ADMIN"),
            User.IsInRole("WAREHOUSE_STAFF") || User.IsInRole("STAFF"),
            User.Identity?.Name ?? "Người dùng");
    }

    private IActionResult MapResponse<T>(PianoBeauty.Application.Common.Models.Result<T> result)
    {
        return result.IsSuccess
            ? Ok(result.Data)
            : ErrorResult(result.StatusCode, result.Error);
    }

    private IActionResult MapResponse(PianoBeauty.Application.Common.Models.Result result)
    {
        return result.IsSuccess
            ? Ok()
            : ErrorResult(result.StatusCode, result.Error);
    }

    private IActionResult ErrorResult(int statusCode, string? message)
    {
        return statusCode switch
        {
            403 => Forbid(),
            404 => NotFound(),
            _ => StatusCode(statusCode, new { error = new { message } })
        };
    }
}
