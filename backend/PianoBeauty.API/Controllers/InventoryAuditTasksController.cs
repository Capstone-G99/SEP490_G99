using System.Security.Claims;
using System.Text.Json.Nodes;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/inventory-audit-tasks")]
[Authorize]
public sealed class InventoryAuditTasksController(ISender sender) : ControllerBase
{
    public record LegacyData(List<JsonObject> Tasks, List<JsonObject> Reports);

    [HttpGet]
    public Task<IActionResult> GetAll(CancellationToken ct = default) =>
        sender.Send(new GetInventoryAuditTasksRequest(User), ct);

    [HttpPost]
    public Task<IActionResult> Create(JsonObject input, CancellationToken ct) =>
        sender.Send(new CreateInventoryAuditTaskRequest(input, User), ct);

    [HttpPost("import")]
    public Task<IActionResult> Import(LegacyData input, CancellationToken ct) =>
        sender.Send(new ImportInventoryAuditTasksRequest(input, User), ct);

    [HttpPost("{taskId}/extension-request")]
    public Task<IActionResult> RequestExtension(string taskId, JsonObject input) =>
        sender.Send(new RequestInventoryAuditExtensionRequest(taskId, input, User));

    [HttpPost("{taskId}/extension-request/reject")]
    public Task<IActionResult> RejectExtension(string taskId) =>
        sender.Send(new RejectInventoryAuditExtensionRequest(taskId, User));

    [HttpPatch("{taskId}")]
    public Task<IActionResult> Update(string taskId, JsonObject updates) =>
        sender.Send(new UpdateInventoryAuditTaskRequest(taskId, updates, User));

    [HttpPost("{taskId}/report")]
    public Task<IActionResult> Submit(string taskId, JsonObject input) =>
        sender.Send(new SubmitInventoryAuditReportRequest(taskId, input, User));

    [HttpGet("{taskId}/items/{itemKey}/history")]
    public Task<IActionResult> ItemHistory(string taskId, string itemKey, CancellationToken ct) =>
        sender.Send(new GetInventoryAuditItemHistoryRequest(taskId, itemKey, User), ct);

    [HttpDelete("{taskId}")]
    public Task<IActionResult> Delete(string taskId) =>
        sender.Send(new DeleteInventoryAuditTaskRequest(taskId, User));
}

public sealed record GetInventoryAuditTasksRequest(ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record CreateInventoryAuditTaskRequest(JsonObject Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record ImportInventoryAuditTasksRequest(InventoryAuditTasksController.LegacyData Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record RequestInventoryAuditExtensionRequest(string TaskId, JsonObject Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record RejectInventoryAuditExtensionRequest(string TaskId, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record UpdateInventoryAuditTaskRequest(string TaskId, JsonObject Updates, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record SubmitInventoryAuditReportRequest(string TaskId, JsonObject Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record GetInventoryAuditItemHistoryRequest(string TaskId, string ItemKey, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record DeleteInventoryAuditTaskRequest(string TaskId, ClaimsPrincipal User) : IRequest<IActionResult>;
