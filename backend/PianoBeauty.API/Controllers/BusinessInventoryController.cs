using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Inventory.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.API.Controllers;

[ApiController, Route("api/v1/business-inventory"), Authorize]
public sealed class BusinessInventoryController(ISender sender) : ControllerBase
{
    [HttpGet("part-lot-sources"), Authorize(Roles="BUSINESS_OWNER,ADMIN")]
    public IActionResult LotSources(CancellationToken ct) => StatusCode(StatusCodes.Status410Gone, "Nguồn lô theo Batch/PO đã được gỡ bỏ.");
    [HttpPost("part-lots/reconcile"), Authorize(Roles="BUSINESS_OWNER,ADMIN")]
    public IActionResult ReconcileLot(ReconcilePartLotDto x, CancellationToken ct) => StatusCode(StatusCodes.Status410Gone, "Đối chiếu lô theo Batch/PO đã được gỡ bỏ.");
    [HttpGet("repair-material-requests"), Authorize(Roles="BUSINESS_OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,REPAIR_TECHNICIAN,WAREHOUSE_STAFF,STAFF")]
    public Task<IActionResult> MaterialRequests(CancellationToken ct) => Q(BusinessInventoryOperation.MaterialRequests, null, ct);
    [HttpPost("repairs/{id:long}/issue-materials"), Authorize(Roles="WAREHOUSE_STAFF,STAFF,ADMIN,REPAIR_TECHNICIAN,BUSINESS_OWNER,MANAGER,WAREHOUSE_MANAGER")]
    public Task<IActionResult> IssueMaterials(long id, CancellationToken ct, [FromBody(EmptyBodyBehavior=Microsoft.AspNetCore.Mvc.ModelBinding.EmptyBodyBehavior.Allow)] IssueRepairMaterialsDto? input=null) => C(BusinessInventoryOperation.IssueMaterials, (id,input), ct);
    [HttpGet("repairs/{id:long}/review"), Authorize(Roles="BUSINESS_OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,REPAIR_TECHNICIAN")]
    public Task<IActionResult> RepairReview(long id, CancellationToken ct) => Q(BusinessInventoryOperation.RepairReview, id, ct);
    [HttpPost("orders/{id:long}/approve-incidents"), Authorize(Roles="BUSINESS_OWNER,ADMIN")]
    public Task<IActionResult> ApproveIncidents(long id, CancellationToken ct) => C(BusinessInventoryOperation.ApproveIncidents, id, ct);
    [HttpGet("repair-materials"), Authorize(Roles="BUSINESS_OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,REPAIR_TECHNICIAN,WAREHOUSE_STAFF,STAFF")]
    public Task<IActionResult> RepairMaterials(CancellationToken ct, [FromQuery] long? repairOrderId=null) => Q(BusinessInventoryOperation.RepairMaterials, repairOrderId, ct);
    [HttpGet("on-site-repair-materials"), Authorize(Roles="BUSINESS_OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,REPAIR_TECHNICIAN,WAREHOUSE_STAFF,STAFF")]
    public Task<IActionResult> OnSiteRepairMaterials(CancellationToken ct) => Q(BusinessInventoryOperation.OnSiteRepairMaterials, null, ct);
    [HttpGet("spare-part-issues"), Authorize(Roles="BUSINESS_OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,REPAIR_TECHNICIAN,WAREHOUSE_STAFF,STAFF")]
    public Task<IActionResult> SparePartIssues(CancellationToken ct) => Q(BusinessInventoryOperation.SparePartIssues, null, ct);
    [HttpPost("repair-materials/{id:long}/usage"), Authorize(Roles="REPAIR_TECHNICIAN,ADMIN")]
    public Task<IActionResult> MaterialUsage(long id, UpdateMaterialUsageDto x, CancellationToken ct) => C(BusinessInventoryOperation.MaterialUsage, (id,x), ct);
    [HttpPut("orders/{id:long}/prices"), Authorize(Roles="BUSINESS_OWNER,ADMIN")]
    public Task<IActionResult> OrderPrices(long id, UpdateOutboundOrderPricesDto x, CancellationToken ct) => C(BusinessInventoryOperation.OrderPrices, (id,x), ct);
    [HttpGet("instrument-groups"), Authorize(Roles="BUSINESS_OWNER,ADMIN,WAREHOUSE_STAFF,STAFF,REPAIR_TECHNICIAN,ACCOUNTANT,SALE_STAFF,SALE")]
    public Task<IActionResult> InstrumentGroups(CancellationToken ct) => Q(BusinessInventoryOperation.InstrumentGroups, null, ct);
    [HttpPut("instrument-groups/{id:long}/selling-price"), Authorize(Roles="BUSINESS_OWNER,ADMIN")]
    public Task<IActionResult> SellingPrice(long id, UpdateSellingPriceDto x, CancellationToken ct) => C(BusinessInventoryOperation.SellingPrice, (id,x), ct);
    [HttpGet("part-groups"), Authorize(Roles="BUSINESS_OWNER,ADMIN,WAREHOUSE_STAFF,STAFF,REPAIR_TECHNICIAN,ACCOUNTANT")]
    public Task<IActionResult> PartGroups(CancellationToken ct) => Q(BusinessInventoryOperation.PartGroups, null, ct);
    [HttpGet("part-recommendations/{id:long}"), Authorize(Roles="BUSINESS_OWNER,ADMIN,WAREHOUSE_STAFF,STAFF,REPAIR_TECHNICIAN")]
    public Task<IActionResult> Recommendations(long id, int quantity, CancellationToken ct) => Q(BusinessInventoryOperation.Recommendations, (id,quantity), ct);
    [HttpGet("assessments"), Authorize(Roles="BUSINESS_OWNER,ADMIN,REPAIR_TECHNICIAN,MANAGER,WAREHOUSE_MANAGER")]
    public Task<IActionResult> Assessments([FromQuery] long? repairOrderId=null, [FromQuery] long? instrumentId=null, CancellationToken ct=default) => Q(BusinessInventoryOperation.Assessments, (repairOrderId,instrumentId), ct);
    [HttpPost("assessments"), Authorize(Roles="REPAIR_TECHNICIAN,ADMIN,BUSINESS_OWNER,MANAGER,WAREHOUSE_MANAGER")]
    public Task<IActionResult> Assessment(CreateInstrumentAssessmentDto x, CancellationToken ct) => C(BusinessInventoryOperation.Assessment, x, ct);
    [HttpPost("assessments/{id:long}/review"), Authorize(Roles="BUSINESS_OWNER,ADMIN,MANAGER")]
    public Task<IActionResult> ReviewAssessment(long id, ReviewBusinessInventoryDto x, CancellationToken ct) => C(BusinessInventoryOperation.ReviewAssessment, (id,x), ct);
    [HttpPost("repair-orders/{repairOrderId:long}/review-unrepairable"), Authorize(Roles="BUSINESS_OWNER,ADMIN,MANAGER")]
    public Task<IActionResult> ReviewUnrepairableOrder(long repairOrderId, ReviewBusinessInventoryDto x, CancellationToken ct) => C(BusinessInventoryOperation.ReviewUnrepairableOrder, (repairOrderId,x), ct);
    [HttpGet("returns"), Authorize(Roles="BUSINESS_OWNER,ADMIN,ACCOUNTANT,WAREHOUSE_STAFF,STAFF,REPAIR_TECHNICIAN")]
    public Task<IActionResult> Returns(CancellationToken ct) => Q(BusinessInventoryOperation.Returns, null, ct);
    [HttpPost("returns"), Authorize(Roles="BUSINESS_OWNER,ADMIN,ACCOUNTANT")]
    public Task<IActionResult> RequestReturn(CreateCustomerReturnDto x, CancellationToken ct) => C(BusinessInventoryOperation.RequestReturn, x, ct);
    [HttpPost("returns/{id:long}/receive"), Authorize(Roles="WAREHOUSE_STAFF,STAFF,ADMIN")]
    public Task<IActionResult> ReceiveReturn(long id, ReceiveCustomerReturnDto x, CancellationToken ct) => C(BusinessInventoryOperation.ReceiveReturn, (id,x), ct);
    [HttpPost("returns/{id:long}/inspect"), Authorize(Roles="REPAIR_TECHNICIAN,ADMIN")]
    public Task<IActionResult> InspectReturn(long id, InspectCustomerReturnDto x, CancellationToken ct) => C(BusinessInventoryOperation.InspectReturn, (id,x), ct);
    [HttpGet("stocktakes"), Authorize(Roles="BUSINESS_OWNER,ADMIN,WAREHOUSE_STAFF,STAFF")]
    public Task<IActionResult> Stocktakes(CancellationToken ct) => Q(BusinessInventoryOperation.Stocktakes, null, ct);
    [HttpPost("stocktakes"), Authorize(Roles="BUSINESS_OWNER,ADMIN")]
    public Task<IActionResult> CreateStocktake(CreateStocktakeDto x, CancellationToken ct) => C(BusinessInventoryOperation.CreateStocktake, x, ct);
    [HttpPost("stocktakes/{id:long}/submit"), Authorize(Roles="WAREHOUSE_STAFF,STAFF,ADMIN")]
    public Task<IActionResult> SubmitCount(long id, List<StocktakeCountDto> x, CancellationToken ct) => C(BusinessInventoryOperation.SubmitCount, (id,x), ct);
    [HttpPost("stocktakes/{id:long}/review"), Authorize(Roles="BUSINESS_OWNER,ADMIN")]
    public Task<IActionResult> ReviewCount(long id, ReviewBusinessInventoryDto x, CancellationToken ct) => C(BusinessInventoryOperation.ReviewCount, (id,x), ct);

    private Task<IActionResult> Q(BusinessInventoryOperation op, object? value, CancellationToken ct) => Send(new BusinessInventoryQuery(op,value,Actor()),ct);
    private Task<IActionResult> C(BusinessInventoryOperation op, object? value, CancellationToken ct) => Send(new BusinessInventoryCommand(op,value,Actor()),ct);
    private async Task<IActionResult> Send(IRequest<PianoBeauty.Application.Common.Models.Result<BusinessInventoryResponseDto>> request, CancellationToken ct)
    {
        var r=await sender.Send(request,ct);
        if(!r.IsSuccess) return r.StatusCode switch {400=>BadRequest(r.Error),401=>Unauthorized(r.Error),403=>Forbid(),404=>NotFound(),409=>Conflict(r.Error),_=>StatusCode(r.StatusCode,r.Error)};
        if(r.StatusCode==204)return NoContent();
        return r.Data!.IsEmpty?Ok():Ok(r.Data.Value);
    }
    private BusinessInventoryActorDto Actor()
    {
        var roles=new[]{"BUSINESS_OWNER","ADMIN","MANAGER","WAREHOUSE_MANAGER","WAREHOUSE_STAFF","STAFF","ACCOUNTANT","REPAIR_TECHNICIAN","TECHNICIAN","SALE_STAFF","SALE"}.Where(User.IsInRole).ToArray();
        return new(roles,User.Identity?.Name??"Người dùng");
    }
}
