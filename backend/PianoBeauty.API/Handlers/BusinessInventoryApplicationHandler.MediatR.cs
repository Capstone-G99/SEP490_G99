using System.Security.Claims;
using MediatR;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Controllers;

namespace PianoBeauty.API.Handlers;

public partial class BusinessInventoryApplicationHandler :
    IRequestHandler<GetPartLotSourcesRequest, IActionResult>, IRequestHandler<ReconcilePartLotRequest, IActionResult>,
    IRequestHandler<GetRepairMaterialRequestsRequest, IActionResult>, IRequestHandler<IssueRepairMaterialsRequest, IActionResult>,
    IRequestHandler<GetRepairReviewRequest, IActionResult>, IRequestHandler<ApproveOrderIncidentsRequest, IActionResult>,
    IRequestHandler<GetRepairMaterialsRequest, IActionResult>, IRequestHandler<GetOnSiteRepairMaterialsRequest, IActionResult>,
    IRequestHandler<GetSparePartIssuesRequest, IActionResult>,
    IRequestHandler<UpdateMaterialUsageRequest, IActionResult>, IRequestHandler<UpdateOrderPricesRequest, IActionResult>,
    IRequestHandler<GetInstrumentGroupsRequest, IActionResult>, IRequestHandler<UpdateSellingPriceRequest, IActionResult>,
    IRequestHandler<GetPartGroupsRequest, IActionResult>, IRequestHandler<GetPartRecommendationsRequest, IActionResult>,
    IRequestHandler<GetAssessmentsRequest, IActionResult>, IRequestHandler<CreateAssessmentRequest, IActionResult>,
    IRequestHandler<ReviewAssessmentRequest, IActionResult>, IRequestHandler<ReviewUnrepairableOrderRequest, IActionResult>,
    IRequestHandler<GetCustomerReturnsRequest, IActionResult>, IRequestHandler<CreateCustomerReturnRequest, IActionResult>,
    IRequestHandler<ReceiveCustomerReturnRequest, IActionResult>, IRequestHandler<InspectCustomerReturnRequest, IActionResult>,
    IRequestHandler<GetStocktakesRequest, IActionResult>, IRequestHandler<CreateStocktakeRequest, IActionResult>,
    IRequestHandler<SubmitStocktakeRequest, IActionResult>, IRequestHandler<ReviewStocktakeRequest, IActionResult>
{
    private void UseUser(ClaimsPrincipal user) => ControllerContext = new ControllerContext
    { HttpContext = new DefaultHttpContext { User = user } };

    public Task<IActionResult> Handle(GetPartLotSourcesRequest r, CancellationToken ct) { UseUser(r.User); return Task.FromResult(LotSources(ct)); }
    public Task<IActionResult> Handle(ReconcilePartLotRequest r, CancellationToken ct) { UseUser(r.User); return Task.FromResult(ReconcileLot(r.Input, ct)); }
    public Task<IActionResult> Handle(GetRepairMaterialRequestsRequest r, CancellationToken ct) { UseUser(r.User); return MaterialRequests(ct); }
    public Task<IActionResult> Handle(IssueRepairMaterialsRequest r, CancellationToken ct) { UseUser(r.User); return IssueMaterials(r.Id, ct, r.Input); }
    public Task<IActionResult> Handle(GetRepairReviewRequest r, CancellationToken ct) { UseUser(r.User); return RepairReview(r.Id, ct); }
    public Task<IActionResult> Handle(ApproveOrderIncidentsRequest r, CancellationToken ct) { UseUser(r.User); return ApproveIncidents(r.Id, ct); }
    public Task<IActionResult> Handle(GetRepairMaterialsRequest r, CancellationToken ct) { UseUser(r.User); return RepairMaterials(ct, r.RepairOrderId); }
    public Task<IActionResult> Handle(GetOnSiteRepairMaterialsRequest r, CancellationToken ct) { UseUser(r.User); return OnSiteRepairMaterials(ct); }
    public Task<IActionResult> Handle(GetSparePartIssuesRequest r, CancellationToken ct) { UseUser(r.User); return SparePartIssues(ct); }
    public Task<IActionResult> Handle(UpdateMaterialUsageRequest r, CancellationToken ct) { UseUser(r.User); return MaterialUsage(r.Id, r.Input, ct); }
    public Task<IActionResult> Handle(UpdateOrderPricesRequest r, CancellationToken ct) { UseUser(r.User); return OrderPrices(r.Id, r.Input, ct); }
    public Task<IActionResult> Handle(GetInstrumentGroupsRequest r, CancellationToken ct) { UseUser(r.User); return InstrumentGroups(ct); }
    public Task<IActionResult> Handle(UpdateSellingPriceRequest r, CancellationToken ct) { UseUser(r.User); return SellingPrice(r.Id, r.Input, ct); }
    public Task<IActionResult> Handle(GetPartGroupsRequest r, CancellationToken ct) { UseUser(r.User); return PartGroups(ct); }
    public Task<IActionResult> Handle(GetPartRecommendationsRequest r, CancellationToken ct) { UseUser(r.User); return Recommendations(r.Id, r.Quantity, ct); }
    public Task<IActionResult> Handle(GetAssessmentsRequest r, CancellationToken ct) { UseUser(r.User); return Assessments(r.RepairOrderId, r.InstrumentId, ct); }
    public Task<IActionResult> Handle(CreateAssessmentRequest r, CancellationToken ct) { UseUser(r.User); return Assessment(r.Input, ct); }
    public Task<IActionResult> Handle(ReviewAssessmentRequest r, CancellationToken ct) { UseUser(r.User); return ReviewAssessment(r.Id, r.Input, ct); }
    public Task<IActionResult> Handle(ReviewUnrepairableOrderRequest r, CancellationToken ct) { UseUser(r.User); return ReviewUnrepairableOrder(r.RepairOrderId, r.Input, ct); }
    public Task<IActionResult> Handle(GetCustomerReturnsRequest r, CancellationToken ct) { UseUser(r.User); return Returns(ct); }
    public Task<IActionResult> Handle(CreateCustomerReturnRequest r, CancellationToken ct) { UseUser(r.User); return RequestReturn(r.Input, ct); }
    public Task<IActionResult> Handle(ReceiveCustomerReturnRequest r, CancellationToken ct) { UseUser(r.User); return ReceiveReturn(r.Id, r.Input, ct); }
    public Task<IActionResult> Handle(InspectCustomerReturnRequest r, CancellationToken ct) { UseUser(r.User); return InspectReturn(r.Id, r.Input, ct); }
    public Task<IActionResult> Handle(GetStocktakesRequest r, CancellationToken ct) { UseUser(r.User); return Stocktakes(ct); }
    public Task<IActionResult> Handle(CreateStocktakeRequest r, CancellationToken ct) { UseUser(r.User); return CreateStocktake(r.Input, ct); }
    public Task<IActionResult> Handle(SubmitStocktakeRequest r, CancellationToken ct) { UseUser(r.User); return SubmitCount(r.Id, r.Input, ct); }
    public Task<IActionResult> Handle(ReviewStocktakeRequest r, CancellationToken ct) { UseUser(r.User); return ReviewCount(r.Id, r.Input, ct); }
}
