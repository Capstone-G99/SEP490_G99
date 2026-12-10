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
    public async Task<IActionResult> GetAll(CancellationToken ct = default) =>
        Map(await sender.Send(new GetInventoryAuditTasksQuery(Actor()), ct));

    [HttpPost]
    public async Task<IActionResult> Create(JsonObject input, CancellationToken ct) =>
        Map(await sender.Send(new CreateInventoryAuditTaskCommand(input, Actor()), ct));

    [HttpPost("import")]
    public async Task<IActionResult> Import(InventoryAuditLegacyDataDto input, CancellationToken ct) =>
        Map(await sender.Send(new ImportInventoryAuditTasksCommand(input, Actor()), ct));

    [HttpPost("{taskId}/extension-request")]
    public async Task<IActionResult> RequestExtension(string taskId, JsonObject input, CancellationToken ct = default) =>
        Map(await sender.Send(new RequestInventoryAuditExtensionCommand(taskId, input, Actor()), ct));

    [HttpPost("{taskId}/extension-request/reject")]
    public async Task<IActionResult> RejectExtension(string taskId, CancellationToken ct = default) =>
        Map(await sender.Send(new RejectInventoryAuditExtensionCommand(taskId, Actor()), ct));

    [HttpPatch("{taskId}")]
    public async Task<IActionResult> Update(string taskId, JsonObject updates, CancellationToken ct = default) =>
        Map(await sender.Send(new UpdateInventoryAuditTaskCommand(taskId, updates, Actor()), ct));

    [HttpPost("{taskId}/report")]
    public async Task<IActionResult> Submit(string taskId, JsonObject input, CancellationToken ct = default) =>
        Map(await sender.Send(new SubmitInventoryAuditReportCommand(taskId, input, Actor()), ct));

    [HttpGet("{taskId}/items/{itemKey}/history")]
    public async Task<IActionResult> ItemHistory(string taskId, string itemKey, CancellationToken ct) =>
        Map(await sender.Send(new GetInventoryAuditItemHistoryQuery(taskId, itemKey, Actor()), ct));

    [HttpDelete("{taskId}")]
    public async Task<IActionResult> Delete(string taskId, CancellationToken ct = default) =>
        Map(await sender.Send(new DeleteInventoryAuditTaskCommand(taskId, Actor()), ct));

    private InventoryAuditActorDto Actor() => new(
        User.IsInRole("BUSINESS_OWNER") || User.IsInRole("OWNER") || User.IsInRole("ADMIN"),
        User.IsInRole("WAREHOUSE_STAFF") || User.IsInRole("STAFF"),
        User.Identity?.Name ?? "Người dùng");

    private IActionResult Map<T>(PianoBeauty.Application.Common.Models.Result<T> result) => result.IsSuccess
        ? Ok(result.Data)
        : ErrorResult(result.StatusCode, result.Error);

    private IActionResult Map(PianoBeauty.Application.Common.Models.Result result) => result.IsSuccess
        ? Ok()
        : ErrorResult(result.StatusCode, result.Error);

    private IActionResult ErrorResult(int statusCode, string? message) => statusCode switch
    {
        403 => Forbid(),
        404 => NotFound(),
        _ => StatusCode(statusCode, new { error = new { message } })
    };
}
