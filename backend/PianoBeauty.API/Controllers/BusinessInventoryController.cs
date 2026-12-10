using System.Security.Claims;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/business-inventory")]
[Authorize]
public sealed class BusinessInventoryController(ISender sender) : ControllerBase
{
    public record PriceInput(decimal Price);
    public record AssessmentInput(long InstrumentId, long? RepairOrderId, bool IsUnrepairable, decimal EstimatedCost, string Reason);
    public record ReviewInput(bool Approve, string? Notes = null);
    public record ReturnInput(string RequestKey, long OutboundOrderItemId, string Reason);
    public record ReceiveReturnInput(long LocationId);
    public record ReturnInspectionInput(string Result);
    public record StocktakeInput(string Title, long AssignedTo, List<long> LocationIds);
    public record CountInput(long StocktakeLineId, int CountedQuantity, bool IsDamaged, string Notes);
    public record OrderPriceLine(long OutboundOrderItemId, decimal Price);
    public record OrderPricingInput(string SalesChannel, List<OrderPriceLine> Items);
    public record MaterialUsageInput(int UsedQuantity);
    public record IssueMaterialsInput(List<RepairMaterialPick>? Picks = null, string? OverrideReason = null);
    public record ReconcileLotInput(long SparePartId, long BatchItemId, string ContainerName, int Quantity, long LocationId, DateTime ReceivedAt);

    [HttpGet("part-lot-sources")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public IActionResult LotSources(CancellationToken ct) => StatusCode(StatusCodes.Status410Gone,
        "Nguồn lô theo Batch/PO đã được gỡ bỏ.");

    [HttpPost("part-lots/reconcile")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public IActionResult ReconcileLot(ReconcileLotInput input, CancellationToken ct) =>
        StatusCode(StatusCodes.Status410Gone, "Đối chiếu lô theo Batch/PO đã được gỡ bỏ.");

    [HttpGet("repair-material-requests")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,REPAIR_TECHNICIAN,WAREHOUSE_STAFF,STAFF")]
    public Task<IActionResult> MaterialRequests(CancellationToken ct) => sender.Send(new GetRepairMaterialRequestsRequest(User), ct);

    [HttpPost("repairs/{id:long}/issue-materials")]
    [Authorize(Roles = "WAREHOUSE_STAFF,STAFF,ADMIN,REPAIR_TECHNICIAN,BUSINESS_OWNER,MANAGER,WAREHOUSE_MANAGER")]
    public Task<IActionResult> IssueMaterials(long id, CancellationToken ct,
        [FromBody(EmptyBodyBehavior = Microsoft.AspNetCore.Mvc.ModelBinding.EmptyBodyBehavior.Allow)] IssueMaterialsInput? input = null) =>
        sender.Send(new IssueRepairMaterialsRequest(id, input, User), ct);

    [HttpGet("repairs/{id:long}/review")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,REPAIR_TECHNICIAN")]
    public Task<IActionResult> RepairReview(long id, CancellationToken ct) => sender.Send(new GetRepairReviewRequest(id, User), ct);

    [HttpPost("orders/{id:long}/approve-incidents")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public Task<IActionResult> ApproveIncidents(long id, CancellationToken ct) => sender.Send(new ApproveOrderIncidentsRequest(id, User), ct);

    [HttpGet("repair-materials")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,REPAIR_TECHNICIAN,WAREHOUSE_STAFF,STAFF")]
    public Task<IActionResult> RepairMaterials(CancellationToken ct, [FromQuery] long? repairOrderId = null) =>
        sender.Send(new GetRepairMaterialsRequest(repairOrderId, User), ct);

    [HttpGet("on-site-repair-materials")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,REPAIR_TECHNICIAN,WAREHOUSE_STAFF,STAFF")]
    public Task<IActionResult> OnSiteRepairMaterials(CancellationToken ct) => sender.Send(new GetOnSiteRepairMaterialsRequest(User), ct);

    [HttpGet("spare-part-issues")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,REPAIR_TECHNICIAN,WAREHOUSE_STAFF,STAFF")]
    public Task<IActionResult> SparePartIssues(CancellationToken ct) => sender.Send(new GetSparePartIssuesRequest(User), ct);

    [HttpPost("repair-materials/{id:long}/usage")]
    [Authorize(Roles = "REPAIR_TECHNICIAN,ADMIN")]
    public Task<IActionResult> MaterialUsage(long id, MaterialUsageInput input, CancellationToken ct) =>
        sender.Send(new UpdateMaterialUsageRequest(id, input, User), ct);

    [HttpPut("orders/{id:long}/prices")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public Task<IActionResult> OrderPrices(long id, OrderPricingInput input, CancellationToken ct) =>
        sender.Send(new UpdateOrderPricesRequest(id, input, User), ct);

    [HttpGet("instrument-groups")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,WAREHOUSE_STAFF,STAFF,REPAIR_TECHNICIAN,ACCOUNTANT,SALE_STAFF,SALE")]
    public Task<IActionResult> InstrumentGroups(CancellationToken ct) => sender.Send(new GetInstrumentGroupsRequest(User), ct);

    [HttpPut("instrument-groups/{id:long}/selling-price")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public Task<IActionResult> SellingPrice(long id, PriceInput input, CancellationToken ct) => sender.Send(new UpdateSellingPriceRequest(id, input, User), ct);

    [HttpGet("part-groups")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,WAREHOUSE_STAFF,STAFF,REPAIR_TECHNICIAN,ACCOUNTANT")]
    public Task<IActionResult> PartGroups(CancellationToken ct) => sender.Send(new GetPartGroupsRequest(User), ct);

    [HttpGet("part-recommendations/{id:long}")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,WAREHOUSE_STAFF,STAFF,REPAIR_TECHNICIAN")]
    public Task<IActionResult> Recommendations(long id, int quantity, CancellationToken ct) => sender.Send(new GetPartRecommendationsRequest(id, quantity, User), ct);

    [HttpGet("assessments")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,REPAIR_TECHNICIAN,MANAGER,WAREHOUSE_MANAGER")]
    public Task<IActionResult> Assessments([FromQuery] long? repairOrderId = null, [FromQuery] long? instrumentId = null,
        CancellationToken ct = default) => sender.Send(new GetAssessmentsRequest(repairOrderId, instrumentId, User), ct);

    [HttpPost("assessments")]
    [Authorize(Roles = "REPAIR_TECHNICIAN,ADMIN,BUSINESS_OWNER,MANAGER,WAREHOUSE_MANAGER")]
    public Task<IActionResult> Assessment(AssessmentInput input, CancellationToken ct) => sender.Send(new CreateAssessmentRequest(input, User), ct);

    [HttpPost("assessments/{id:long}/review")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,MANAGER")]
    public Task<IActionResult> ReviewAssessment(long id, ReviewInput input, CancellationToken ct) => sender.Send(new ReviewAssessmentRequest(id, input, User), ct);

    [HttpPost("repair-orders/{repairOrderId:long}/review-unrepairable")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,MANAGER")]
    public Task<IActionResult> ReviewUnrepairableOrder(long repairOrderId, ReviewInput input, CancellationToken ct) =>
        sender.Send(new ReviewUnrepairableOrderRequest(repairOrderId, input, User), ct);

    [HttpGet("returns")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,ACCOUNTANT,WAREHOUSE_STAFF,STAFF,REPAIR_TECHNICIAN")]
    public Task<IActionResult> Returns(CancellationToken ct) => sender.Send(new GetCustomerReturnsRequest(User), ct);

    [HttpPost("returns")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,ACCOUNTANT")]
    public Task<IActionResult> RequestReturn(ReturnInput input, CancellationToken ct) => sender.Send(new CreateCustomerReturnRequest(input, User), ct);

    [HttpPost("returns/{id:long}/receive")]
    [Authorize(Roles = "WAREHOUSE_STAFF,STAFF,ADMIN")]
    public Task<IActionResult> ReceiveReturn(long id, ReceiveReturnInput input, CancellationToken ct) => sender.Send(new ReceiveCustomerReturnRequest(id, input, User), ct);

    [HttpPost("returns/{id:long}/inspect")]
    [Authorize(Roles = "REPAIR_TECHNICIAN,ADMIN")]
    public Task<IActionResult> InspectReturn(long id, ReturnInspectionInput input, CancellationToken ct) => sender.Send(new InspectCustomerReturnRequest(id, input, User), ct);

    [HttpGet("stocktakes")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,WAREHOUSE_STAFF,STAFF")]
    public Task<IActionResult> Stocktakes(CancellationToken ct) => sender.Send(new GetStocktakesRequest(User), ct);

    [HttpPost("stocktakes")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public Task<IActionResult> CreateStocktake(StocktakeInput input, CancellationToken ct) => sender.Send(new CreateStocktakeRequest(input, User), ct);

    [HttpPost("stocktakes/{id:long}/submit")]
    [Authorize(Roles = "WAREHOUSE_STAFF,STAFF,ADMIN")]
    public Task<IActionResult> SubmitCount(long id, List<CountInput> input, CancellationToken ct) => sender.Send(new SubmitStocktakeRequest(id, input, User), ct);

    [HttpPost("stocktakes/{id:long}/review")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public Task<IActionResult> ReviewCount(long id, ReviewInput input, CancellationToken ct) => sender.Send(new ReviewStocktakeRequest(id, input, User), ct);
}

public sealed record GetPartLotSourcesRequest(ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record ReconcilePartLotRequest(BusinessInventoryController.ReconcileLotInput Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record GetRepairMaterialRequestsRequest(ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record IssueRepairMaterialsRequest(long Id, BusinessInventoryController.IssueMaterialsInput? Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record GetRepairReviewRequest(long Id, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record ApproveOrderIncidentsRequest(long Id, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record GetRepairMaterialsRequest(long? RepairOrderId, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record GetOnSiteRepairMaterialsRequest(ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record GetSparePartIssuesRequest(ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record UpdateMaterialUsageRequest(long Id, BusinessInventoryController.MaterialUsageInput Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record UpdateOrderPricesRequest(long Id, BusinessInventoryController.OrderPricingInput Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record GetInstrumentGroupsRequest(ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record UpdateSellingPriceRequest(long Id, BusinessInventoryController.PriceInput Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record GetPartGroupsRequest(ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record GetPartRecommendationsRequest(long Id, int Quantity, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record GetAssessmentsRequest(long? RepairOrderId, long? InstrumentId, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record CreateAssessmentRequest(BusinessInventoryController.AssessmentInput Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record ReviewAssessmentRequest(long Id, BusinessInventoryController.ReviewInput Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record ReviewUnrepairableOrderRequest(long RepairOrderId, BusinessInventoryController.ReviewInput Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record GetCustomerReturnsRequest(ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record CreateCustomerReturnRequest(BusinessInventoryController.ReturnInput Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record ReceiveCustomerReturnRequest(long Id, BusinessInventoryController.ReceiveReturnInput Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record InspectCustomerReturnRequest(long Id, BusinessInventoryController.ReturnInspectionInput Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record GetStocktakesRequest(ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record CreateStocktakeRequest(BusinessInventoryController.StocktakeInput Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record SubmitStocktakeRequest(long Id, List<BusinessInventoryController.CountInput> Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record ReviewStocktakeRequest(long Id, BusinessInventoryController.ReviewInput Input, ClaimsPrincipal User) : IRequest<IActionResult>;
