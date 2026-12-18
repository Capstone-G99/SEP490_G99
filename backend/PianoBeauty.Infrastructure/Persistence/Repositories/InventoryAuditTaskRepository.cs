using System.Text.Json;
using System.Text.Json.Nodes;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class InventoryAuditTaskRepository(
    InventoryAuditStore store,
    PianoBeautyDbContext db,
    ICurrentUserService currentUser)
    : IInventoryAuditTaskRepository
{
    public async Task<Result<InventoryAuditTaskListDto>> GetAllAsync(InventoryAuditActorDto actor, CancellationToken ct)
    {
        var result = await For(actor).GetAll(ct);
        if (result.StatusCode != 200)
        {
            return Failure<InventoryAuditTaskListDto>(result);
        }

        var json = JsonSerializer.SerializeToNode(result.Data)!.AsObject();
        return Result<InventoryAuditTaskListDto>.Success(new(
            json["tasks"]?.AsArray().OfType<JsonObject>().ToList() ?? [],
            json["reports"]?.AsArray().OfType<JsonObject>().ToList() ?? []));
    }

    public async Task<Result<JsonObject>> CreateAsync(JsonObject input, InventoryAuditActorDto actor, CancellationToken ct)
    {
        return await Json(await For(actor).Create(input, ct));
    }

    public async Task<Result<InventoryAuditImportResultDto>> ImportAsync(
        InventoryAuditLegacyDataDto input,
        InventoryAuditActorDto actor,
        CancellationToken ct)
    {
        var result = await For(actor).Import(input, ct);
        if (result.StatusCode != 200)
        {
            return Failure<InventoryAuditImportResultDto>(result);
        }

        var json = JsonSerializer.SerializeToNode(result.Data)!.AsObject();
        return Result<InventoryAuditImportResultDto>.Success(new(json["imported"]?.GetValue<int>() ?? 0));
    }

    public async Task<Result<JsonObject>> RequestExtensionAsync(
        string taskId,
        JsonObject input,
        InventoryAuditActorDto actor,
        CancellationToken ct)
    {
        return await Json(await For(actor).RequestExtension(taskId, input));
    }

    public async Task<Result<InventoryAuditExtensionRejectionDto>> RejectExtensionAsync(string taskId, InventoryAuditActorDto actor, CancellationToken ct)
    {
        var result = await For(actor).RejectExtension(taskId);
        if (result.StatusCode != 200)
        {
            return Failure<InventoryAuditExtensionRejectionDto>(result);
        }

        var json = JsonSerializer.SerializeToNode(result.Data)!.AsObject();
        return Result<InventoryAuditExtensionRejectionDto>.Success(new(
            json["task"]?.AsObject() ?? new JsonObject(), json["report"]?.AsObject() ?? new JsonObject()));
    }

    public async Task<Result<JsonObject>> UpdateAsync(
        string taskId,
        JsonObject updates,
        InventoryAuditActorDto actor,
        CancellationToken ct)
    {
        return await Json(await For(actor).Update(taskId, updates));
    }

    public async Task<Result<JsonObject>> SubmitReportAsync(
        string taskId,
        JsonObject input,
        InventoryAuditActorDto actor,
        CancellationToken ct)
    {
        return await Json(await For(actor).Submit(taskId, input));
    }

    public async Task<Result<JsonObject>> GetItemHistoryAsync(
        string taskId,
        string itemKey,
        InventoryAuditActorDto actor,
        CancellationToken ct)
    {
        return await Json(await For(actor).ItemHistory(taskId, itemKey, ct));
    }

    public async Task<Result> DeleteAsync(string taskId, InventoryAuditActorDto actor, CancellationToken ct)
    {
        var result = await For(actor).Delete(taskId);
        return result.StatusCode == 200
            ? Result.Success()
            : Result.Failure(Message(result), result.StatusCode);
    }

    private InventoryAuditTaskOperations For(InventoryAuditActorDto actor)
    {
        return new(store, db, currentUser, actor);
    }

    private static Task<Result<JsonObject>> Json(OperationOutcome result)
    {
        return Task.FromResult(
        result.StatusCode == 200 && JsonSerializer.SerializeToNode(result.Data) is JsonObject json
            ? Result<JsonObject>.Success(json)
            : Failure<JsonObject>(result));
    }

    private static Result<T> Failure<T>(OperationOutcome result)
    {
        return Result<T>.Failure(Message(result), result.StatusCode);
    }
    private static string Message(OperationOutcome result)
    {
        if (result.Data is not { } value)
        {
            return "Không thể xử lý yêu cầu kiểm kê.";
        }

        var node = JsonSerializer.SerializeToNode(value);
        return node?["error"]?["message"]?.ToString() ?? "Không thể xử lý yêu cầu kiểm kê.";
    }
}
