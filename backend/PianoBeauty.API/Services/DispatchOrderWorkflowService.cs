using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.API.Services;

public sealed class DispatchOrderWorkflowService(DispatchOrderOperations operations) : IDispatchOrderWorkflow
{
    public Task<Result<DispatchOrderResponseDto>> ConfirmRefundItemsAsync(long id, ConfirmDispatchRefundDto input, DispatchOrderActorDto actor, CancellationToken ct)
        => Invoke(actor, () => operations.ConfirmRefundItems(id, input, ct), id, ct);
    public Task<Result<DispatchOrderResponseDto>> GetAllAsync(DispatchOrderActorDto actor, CancellationToken ct)
        => Invoke(actor, () => operations.GetAll(ct));
    public Task<Result<DispatchOrderResponseDto>> UpdateAsync(long id, UpdateDispatchOrderDto input, DispatchOrderActorDto actor, CancellationToken ct)
        => Invoke(actor, () => operations.Update(id, input, ct), id, ct);
    public Task<Result<DispatchOrderResponseDto>> ExportInvoiceAsync(long id, bool includeSellerDetails, DispatchOrderActorDto actor, CancellationToken ct)
        => Invoke(actor, () => operations.ExportInvoice(id, ct, includeSellerDetails), id, ct);
    public Task<Result<DispatchOrderResponseDto>> StoreOnSiteFailureAsync(long id, StoreOnSiteFailureDto input, DispatchOrderActorDto actor, CancellationToken ct)
        => Invoke(actor, () => operations.StoreOnSiteFailure(id, input, ct), id, ct);
    public Task<Result<DispatchOrderResponseDto>> GetReturnTasksAsync(long id, DispatchOrderActorDto actor, CancellationToken ct)
        => Invoke(actor, () => operations.GetReturnTasks(id, ct), id, ct);
    public Task<Result<DispatchOrderResponseDto>> ConfirmReturnArrivalAsync(long id, ConfirmDispatchReturnArrivalDto input, DispatchOrderActorDto actor, CancellationToken ct)
        => Invoke(actor, () => operations.ConfirmReturnArrival(id, input, ct), id, ct);
    public Task<Result<DispatchOrderResponseDto>> AssignReturnedRepairAsync(long id, AssignDispatchReturnDto input, DispatchOrderActorDto actor, CancellationToken ct)
        => Invoke(actor, () => operations.AssignReturnedRepair(id, input, ct), id, ct);
    public Task<Result<DispatchOrderResponseDto>> StoreReturnedRepairAsync(long id, StoreDispatchReturnDto input, DispatchOrderActorDto actor, CancellationToken ct)
        => Invoke(actor, () => operations.StoreReturnedRepair(id, input, ct), id, ct);
    public Task<Result<DispatchOrderResponseDto>> CreateWarrantyAsync(long id, CreateDispatchWarrantyDto input, DispatchOrderActorDto actor, CancellationToken ct)
        => Invoke(actor, () => operations.CreateWarranty(id, input, ct), id, ct);
    public Task<Result<DispatchOrderResponseDto>> ReportWarrantyAsync(long id, string requestId, ReportDispatchWarrantyDto input, DispatchOrderActorDto actor, CancellationToken ct)
        => Invoke(actor, () => operations.ReportWarranty(id, requestId, input, ct), id, ct);

    private async Task<Result<DispatchOrderResponseDto>> Invoke(DispatchOrderActorDto actor, Func<Task<IActionResult>> action, long? dispatchId = null, CancellationToken ct = default)
    {
        if (dispatchId.HasValue && actor.Roles.Any(role => role is "SALE_STAFF" or "SALE")
            && !await operations.SaleOwnsDispatch(dispatchId.Value, ct))
            return Result<DispatchOrderResponseDto>.Failure("KhÃ´ng cÃ³ quyá»n truy cáº­p Ä‘Æ¡n hÃ ng nÃ y.", 403);
        var claims = actor.Roles.Select(role => new Claim(ClaimTypes.Role, role)).ToList();
        claims.Add(new Claim(ClaimTypes.Name, actor.DisplayName));
        operations.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(new ClaimsIdentity(claims, "DispatchOrder")) }
        };
        var result = await action();
        return result switch
        {
            FileContentResult file => Result<DispatchOrderResponseDto>.Success(new(
                FileContents: file.FileContents, ContentType: file.ContentType, FileDownloadName: file.FileDownloadName)),
            OkObjectResult ok => Result<DispatchOrderResponseDto>.Success(new(Value: ok.Value)),
            OkResult => Result<DispatchOrderResponseDto>.Success(new(IsEmpty: true)),
            NoContentResult => Result<DispatchOrderResponseDto>.Success(new(IsEmpty: true), 204),
            ObjectResult value when value.StatusCode is >= 200 and < 300 =>
                Result<DispatchOrderResponseDto>.Success(new(Value: value.Value), value.StatusCode.Value),
            _ => Result<DispatchOrderResponseDto>.Failure(Message(result), Status(result))
        };
    }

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
        if (result is not ObjectResult { Value: { } value }) return "KhÃ´ng thá»ƒ xá»­ lÃ½ yÃªu cáº§u xuáº¥t kho.";
        var node = JsonSerializer.SerializeToNode(value);
        if (node is not System.Text.Json.Nodes.JsonObject json) return node?.ToString() ?? "KhÃ´ng thá»ƒ xá»­ lÃ½ yÃªu cáº§u xuáº¥t kho.";
        return json["error"]?["message"]?.ToString()
            ?? json["message"]?.ToString()
            ?? "KhÃ´ng thá»ƒ xá»­ lÃ½ yÃªu cáº§u xuáº¥t kho.";
    }
}
