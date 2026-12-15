using System.Security.Claims;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.API.Services;

// Transitional port implementation while the persistence operations are being
// extracted from the legacy API class one operation at a time.
public sealed class InventoryAuditTaskWorkflowService(InventoryAuditTaskOperations operations)
    : IInventoryAuditTaskWorkflow
{
    public async Task<Result<InventoryAuditTaskListDto>> GetAllAsync(InventoryAuditActorDto actor, CancellationToken ct)
    {
        UseActor(actor);
        var result = await operations.GetAll(ct);
        if (result is not OkObjectResult ok) return Failure<InventoryAuditTaskListDto>(result);
        var json = JsonSerializer.SerializeToNode(ok.Value)!.AsObject();
        return Result<InventoryAuditTaskListDto>.Success(new(
            json["tasks"]?.AsArray().OfType<JsonObject>().ToList() ?? [],
            json["reports"]?.AsArray().OfType<JsonObject>().ToList() ?? []));
    }

    public async Task<Result<JsonObject>> CreateAsync(JsonObject input, InventoryAuditActorDto actor, CancellationToken ct)
        => await Json(await WithActor(actor, () => operations.Create(input, ct)));

    public async Task<Result<InventoryAuditImportResultDto>> ImportAsync(InventoryAuditLegacyDataDto input, InventoryAuditActorDto actor, CancellationToken ct)
    {
        var result = await WithActor(actor, () => operations.Import(input, ct));
        if (result is not OkObjectResult ok) return Failure<InventoryAuditImportResultDto>(result);
        var json = JsonSerializer.SerializeToNode(ok.Value)!.AsObject();
        return Result<InventoryAuditImportResultDto>.Success(new(json["imported"]?.GetValue<int>() ?? 0));
    }

    public async Task<Result<JsonObject>> RequestExtensionAsync(string taskId, JsonObject input, InventoryAuditActorDto actor, CancellationToken ct)
        => await Json(await WithActor(actor, () => operations.RequestExtension(taskId, input)));

    public async Task<Result<InventoryAuditExtensionRejectionDto>> RejectExtensionAsync(string taskId, InventoryAuditActorDto actor, CancellationToken ct)
    {
        var result = await WithActor(actor, () => operations.RejectExtension(taskId));
        if (result is not OkObjectResult ok) return Failure<InventoryAuditExtensionRejectionDto>(result);
        var json = JsonSerializer.SerializeToNode(ok.Value)!.AsObject();
        return Result<InventoryAuditExtensionRejectionDto>.Success(new(
            json["task"]?.AsObject() ?? new JsonObject(), json["report"]?.AsObject() ?? new JsonObject()));
    }

    public async Task<Result<JsonObject>> UpdateAsync(string taskId, JsonObject updates, InventoryAuditActorDto actor, CancellationToken ct)
        => await Json(await WithActor(actor, () => operations.Update(taskId, updates)));

    public async Task<Result<JsonObject>> SubmitReportAsync(string taskId, JsonObject input, InventoryAuditActorDto actor, CancellationToken ct)
        => await Json(await WithActor(actor, () => operations.Submit(taskId, input)));

    public async Task<Result<JsonObject>> GetItemHistoryAsync(string taskId, string itemKey, InventoryAuditActorDto actor, CancellationToken ct)
        => await Json(await WithActor(actor, () => operations.ItemHistory(taskId, itemKey, ct)));

    public async Task<Result> DeleteAsync(string taskId, InventoryAuditActorDto actor, CancellationToken ct)
    {
        var result = await WithActor(actor, () => operations.Delete(taskId));
        return result is OkResult or OkObjectResult
            ? Result.Success()
            : Result.Failure(Message(result), Status(result));
    }

    private async Task<IActionResult> WithActor(InventoryAuditActorDto actor, Func<Task<IActionResult>> action)
    {
        UseActor(actor);
        return await action();
    }

    private void UseActor(InventoryAuditActorDto actor)
    {
        var claims = new List<Claim> { new(ClaimTypes.Name, actor.DisplayName) };
        if (actor.IsOwner) claims.Add(new(ClaimTypes.Role, "BUSINESS_OWNER"));
        if (actor.IsStaff) claims.Add(new(ClaimTypes.Role, "WAREHOUSE_STAFF"));
        operations.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(new ClaimsIdentity(claims, "InventoryAudit")) }
        };
    }

    private static Task<Result<JsonObject>> Json(IActionResult result) => Task.FromResult(
        result is OkObjectResult ok && JsonSerializer.SerializeToNode(ok.Value) is JsonObject json
            ? Result<JsonObject>.Success(json)
            : Failure<JsonObject>(result));

    private static Result<T> Failure<T>(IActionResult result) => Result<T>.Failure(Message(result), Status(result));
    private static int Status(IActionResult result) => result switch
    {
        ObjectResult value => value.StatusCode ?? 400,
        NotFoundResult => 404,
        ForbidResult => 403,
        UnauthorizedResult => 401,
        _ => 400
    };

    private static string Message(IActionResult result)
    {
        if (result is not ObjectResult { Value: { } value }) return "Không thể xử lý yêu cầu kiểm kê.";
        var node = JsonSerializer.SerializeToNode(value);
        return node?["error"]?["message"]?.ToString() ?? "Không thể xử lý yêu cầu kiểm kê.";
    }
}
