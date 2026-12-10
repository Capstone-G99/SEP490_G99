using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.API.Services;

public sealed class BusinessInventoryWorkflowService(BusinessInventoryOperations operations)
    : IBusinessInventoryWorkflow
{
    public async Task<Result<BusinessInventoryResponseDto>> ExecuteAsync(
        BusinessInventoryOperation operation, object? payload, BusinessInventoryActorDto actor, CancellationToken ct)
    {
        var claims = actor.Roles.Select(role => new Claim(ClaimTypes.Role, role)).ToList();
        claims.Add(new Claim(ClaimTypes.Name, actor.DisplayName));
        operations.ControllerContext = new ControllerContext
        { HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(new ClaimsIdentity(claims, "BusinessInventory")) } };

        var result = await Invoke(operation, payload, ct);
        return result switch
        {
            OkObjectResult ok => Result<BusinessInventoryResponseDto>.Success(new(ok.Value)),
            OkResult => Result<BusinessInventoryResponseDto>.Success(new(IsEmpty: true)),
            NoContentResult => Result<BusinessInventoryResponseDto>.Success(new(IsEmpty: true), 204),
            ObjectResult value when value.StatusCode is >= 200 and < 300 =>
                Result<BusinessInventoryResponseDto>.Success(new(value.Value), value.StatusCode.Value),
            _ => Result<BusinessInventoryResponseDto>.Failure(Message(result), Status(result))
        };
    }

    private Task<IActionResult> Invoke(BusinessInventoryOperation operation, object? payload, CancellationToken ct) => operation switch
    {
        BusinessInventoryOperation.LotSources => Task.FromResult(operations.LotSources(ct)),
        BusinessInventoryOperation.ReconcileLot => Task.FromResult(operations.ReconcileLot((ReconcilePartLotDto)payload!, ct)),
        BusinessInventoryOperation.MaterialRequests => operations.MaterialRequests(ct),
        BusinessInventoryOperation.IssueMaterials => IssueMaterials(payload, ct),
        BusinessInventoryOperation.RepairReview => operations.RepairReview((long)payload!, ct),
        BusinessInventoryOperation.ApproveIncidents => operations.ApproveIncidents((long)payload!, ct),
        BusinessInventoryOperation.RepairMaterials => operations.RepairMaterials(ct, (long?)payload),
        BusinessInventoryOperation.OnSiteRepairMaterials => operations.OnSiteRepairMaterials(ct),
        BusinessInventoryOperation.SparePartIssues => operations.SparePartIssues(ct),
        BusinessInventoryOperation.MaterialUsage => MaterialUsage(payload, ct),
        BusinessInventoryOperation.OrderPrices => OrderPrices(payload, ct),
        BusinessInventoryOperation.InstrumentGroups => operations.InstrumentGroups(ct),
        BusinessInventoryOperation.SellingPrice => SellingPrice(payload, ct),
        BusinessInventoryOperation.PartGroups => operations.PartGroups(ct),
        BusinessInventoryOperation.Recommendations => Recommendations(payload, ct),
        BusinessInventoryOperation.Assessments => Assessments(payload, ct),
        BusinessInventoryOperation.Assessment => operations.Assessment((CreateInstrumentAssessmentDto)payload!, ct),
        BusinessInventoryOperation.ReviewAssessment => ReviewAssessment(payload, ct),
        BusinessInventoryOperation.ReviewUnrepairableOrder => ReviewUnrepairable(payload, ct),
        BusinessInventoryOperation.Returns => operations.Returns(ct),
        BusinessInventoryOperation.RequestReturn => operations.RequestReturn((CreateCustomerReturnDto)payload!, ct),
        BusinessInventoryOperation.ReceiveReturn => ReceiveReturn(payload, ct),
        BusinessInventoryOperation.InspectReturn => InspectReturn(payload, ct),
        BusinessInventoryOperation.Stocktakes => operations.Stocktakes(ct),
        BusinessInventoryOperation.CreateStocktake => operations.CreateStocktake((CreateStocktakeDto)payload!, ct),
        BusinessInventoryOperation.SubmitCount => SubmitCount(payload, ct),
        BusinessInventoryOperation.ReviewCount => ReviewCount(payload, ct),
        _ => Task.FromResult<IActionResult>(new BadRequestObjectResult("Thao tác không hợp lệ."))
    };

    private Task<IActionResult> IssueMaterials(object? value, CancellationToken ct)
    { var p = ((long Id, IssueRepairMaterialsDto? Input))value!; return operations.IssueMaterials(p.Id, ct, p.Input); }
    private Task<IActionResult> MaterialUsage(object? value, CancellationToken ct)
    { var p = ((long Id, UpdateMaterialUsageDto Input))value!; return operations.MaterialUsage(p.Id, p.Input, ct); }
    private Task<IActionResult> OrderPrices(object? value, CancellationToken ct)
    { var p = ((long Id, UpdateOutboundOrderPricesDto Input))value!; return operations.OrderPrices(p.Id, p.Input, ct); }
    private Task<IActionResult> SellingPrice(object? value, CancellationToken ct)
    { var p = ((long Id, UpdateSellingPriceDto Input))value!; return operations.SellingPrice(p.Id, p.Input, ct); }
    private Task<IActionResult> Recommendations(object? value, CancellationToken ct)
    { var p = ((long Id, int Quantity))value!; return operations.Recommendations(p.Id, p.Quantity, ct); }
    private Task<IActionResult> Assessments(object? value, CancellationToken ct)
    { var p = ((long? RepairOrderId, long? InstrumentId))value!; return operations.Assessments(p.RepairOrderId, p.InstrumentId, ct); }
    private Task<IActionResult> ReviewAssessment(object? value, CancellationToken ct)
    { var p = ((long Id, ReviewBusinessInventoryDto Input))value!; return operations.ReviewAssessment(p.Id, p.Input, ct); }
    private Task<IActionResult> ReviewUnrepairable(object? value, CancellationToken ct)
    { var p = ((long Id, ReviewBusinessInventoryDto Input))value!; return operations.ReviewUnrepairableOrder(p.Id, p.Input, ct); }
    private Task<IActionResult> ReceiveReturn(object? value, CancellationToken ct)
    { var p = ((long Id, ReceiveCustomerReturnDto Input))value!; return operations.ReceiveReturn(p.Id, p.Input, ct); }
    private Task<IActionResult> InspectReturn(object? value, CancellationToken ct)
    { var p = ((long Id, InspectCustomerReturnDto Input))value!; return operations.InspectReturn(p.Id, p.Input, ct); }
    private Task<IActionResult> SubmitCount(object? value, CancellationToken ct)
    { var p = ((long Id, List<StocktakeCountDto> Input))value!; return operations.SubmitCount(p.Id, p.Input, ct); }
    private Task<IActionResult> ReviewCount(object? value, CancellationToken ct)
    { var p = ((long Id, ReviewBusinessInventoryDto Input))value!; return operations.ReviewCount(p.Id, p.Input, ct); }

    private static int Status(IActionResult result) => result switch
    { ObjectResult value => value.StatusCode ?? 400, NotFoundResult => 404, ForbidResult => 403, UnauthorizedResult => 401, _ => 400 };

    private static string Message(IActionResult result)
    {
        if (result is not ObjectResult { Value: { } value }) return "Không thể xử lý yêu cầu tồn kho.";
        var node = JsonSerializer.SerializeToNode(value);
        if (node is not System.Text.Json.Nodes.JsonObject json) return node?.ToString() ?? "Không thể xử lý yêu cầu tồn kho.";
        return json["error"]?["message"]?.ToString() ?? json["message"]?.ToString() ?? "Không thể xử lý yêu cầu tồn kho.";
    }
}
