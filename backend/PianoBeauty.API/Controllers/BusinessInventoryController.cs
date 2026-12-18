using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Inventory.Queries;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/business-inventory")]
[Authorize]
public sealed class BusinessInventoryController(ISender sender) : ControllerBase
{
    [HttpGet("part-lot-sources")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public async Task<IActionResult> LotSources(CancellationToken cancellationToken)
    {
        var query = new GetRemovedLotSourcesQuery();
        var result = await sender.Send(query, cancellationToken);
        return MapResponse(result);
    }

    [HttpPost("part-lots/reconcile")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public async Task<IActionResult> ReconcileLot(ReconcilePartLotDto input, CancellationToken cancellationToken)
    {
        var command = new ReconcileRemovedLotCommand();
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpGet("repair-material-requests")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,REPAIR_TECHNICIAN,WAREHOUSE_STAFF,STAFF")]
    public async Task<IActionResult> MaterialRequests(CancellationToken cancellationToken)
    {
        var query = new GetRepairMaterialRequestsQuery();
        var result = await sender.Send(query, cancellationToken);
        return MapResponse(result);
    }

    [HttpPost("repairs/{id:long}/issue-materials")]
    [Authorize(Roles = "WAREHOUSE_STAFF,STAFF,ADMIN,REPAIR_TECHNICIAN,BUSINESS_OWNER,MANAGER,WAREHOUSE_MANAGER")]
    public async Task<IActionResult> IssueMaterials(
        long id,
        CancellationToken cancellationToken,
        [FromBody(EmptyBodyBehavior = Microsoft.AspNetCore.Mvc.ModelBinding.EmptyBodyBehavior.Allow)] IssueRepairMaterialsDto? input = null)
    {
        var command = new IssueRepairMaterialsCommand(id, input, User.IsInRole("REPAIR_TECHNICIAN"));
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpGet("repairs/{id:long}/review")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,REPAIR_TECHNICIAN")]
    public async Task<IActionResult> RepairReview(long id, CancellationToken cancellationToken)
    {
        var query = new GetRepairReviewQuery(id);
        var result = await sender.Send(query, cancellationToken);
        return MapResponse(result);
    }

    [HttpPost("orders/{id:long}/approve-incidents")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public async Task<IActionResult> ApproveIncidents(long id, CancellationToken cancellationToken)
    {
        var command = new ApproveOrderIncidentsCommand(id);
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpGet("repair-materials")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,REPAIR_TECHNICIAN,WAREHOUSE_STAFF,STAFF")]
    public async Task<IActionResult> RepairMaterials(
        CancellationToken cancellationToken,
        [FromQuery] long? repairOrderId = null)
    {
        var query = new GetRepairMaterialsQuery(repairOrderId, User.IsInRole("REPAIR_TECHNICIAN"));
        var result = await sender.Send(query, cancellationToken);
        return MapResponse(result);
    }

    [HttpGet("on-site-repair-materials")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,REPAIR_TECHNICIAN,WAREHOUSE_STAFF,STAFF")]
    public async Task<IActionResult> OnSiteRepairMaterials(CancellationToken cancellationToken)
    {
        var query = new GetOnSiteRepairMaterialsQuery(User.IsInRole("REPAIR_TECHNICIAN"));
        var result = await sender.Send(query, cancellationToken);
        return MapResponse(result);
    }

    [HttpGet("spare-part-issues")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,REPAIR_TECHNICIAN,WAREHOUSE_STAFF,STAFF")]
    public async Task<IActionResult> SparePartIssues(CancellationToken cancellationToken)
    {
        var query = new GetSparePartIssuesQuery(User.IsInRole("REPAIR_TECHNICIAN"));
        var result = await sender.Send(query, cancellationToken);
        return MapResponse(result);
    }

    [HttpPost("repair-materials/{id:long}/usage")]
    [Authorize(Roles = "REPAIR_TECHNICIAN,ADMIN")]
    public async Task<IActionResult> MaterialUsage(
        long id,
        UpdateMaterialUsageDto input,
        CancellationToken cancellationToken)
    {
        var command = new UpdateRepairMaterialUsageCommand(id, input, User.IsInRole("REPAIR_TECHNICIAN"));
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpPut("orders/{id:long}/prices")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public async Task<IActionResult> OrderPrices(
        long id,
        UpdateOutboundOrderPricesDto input,
        CancellationToken cancellationToken)
    {
        var command = new UpdateOutboundOrderPricesCommand(id, input);
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpGet("instrument-groups")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,WAREHOUSE_STAFF,STAFF,REPAIR_TECHNICIAN,ACCOUNTANT,SALE_STAFF,SALE")]
    public async Task<IActionResult> InstrumentGroups(CancellationToken cancellationToken)
    {
        var query = new GetInstrumentGroupsQuery();
        var groups = await sender.Send(query, cancellationToken);
        return Ok(groups);
    }

    [HttpPut("instrument-groups/{id:long}/selling-price")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public async Task<IActionResult> SellingPrice(
        long id,
        UpdateSellingPriceDto input,
        CancellationToken cancellationToken)
    {
        var command = new UpdateRemovedSellingPriceCommand();
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpGet("part-groups")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,WAREHOUSE_STAFF,STAFF,REPAIR_TECHNICIAN,ACCOUNTANT")]
    public async Task<IActionResult> PartGroups(CancellationToken cancellationToken)
    {
        var query = new GetPartGroupsQuery();
        var result = await sender.Send(query, cancellationToken);
        return MapResponse(result);
    }

    [HttpGet("part-recommendations/{id:long}")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,WAREHOUSE_STAFF,STAFF,REPAIR_TECHNICIAN")]
    public async Task<IActionResult> Recommendations(long id, int quantity, CancellationToken cancellationToken)
    {
        var query = new GetPartRecommendationsQuery(id, quantity);
        var result = await sender.Send(query, cancellationToken);
        return MapResponse(result);
    }

    [HttpGet("assessments")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,REPAIR_TECHNICIAN,MANAGER,WAREHOUSE_MANAGER")]
    public async Task<IActionResult> Assessments(
        [FromQuery] long? repairOrderId = null,
        [FromQuery] long? instrumentId = null,
        CancellationToken cancellationToken = default)
    {
        var query = new GetInstrumentAssessmentsQuery(repairOrderId, instrumentId);
        var result = await sender.Send(query, cancellationToken);
        return MapResponse(result);
    }

    [HttpPost("assessments")]
    [Authorize(Roles = "REPAIR_TECHNICIAN,ADMIN,BUSINESS_OWNER,MANAGER,WAREHOUSE_MANAGER")]
    public async Task<IActionResult> Assessment(
        CreateInstrumentAssessmentDto input,
        CancellationToken cancellationToken)
    {
        var command = new CreateInstrumentAssessmentCommand(input, CanAssessOthers(), User.IsInRole("REPAIR_TECHNICIAN"));
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpPost("assessments/{id:long}/review")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,MANAGER")]
    public async Task<IActionResult> ReviewAssessment(
        long id,
        ReviewBusinessInventoryDto input,
        CancellationToken cancellationToken)
    {
        var command = new ReviewInstrumentAssessmentCommand(id, input);
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpPost("repair-orders/{repairOrderId:long}/review-unrepairable")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,MANAGER")]
    public async Task<IActionResult> ReviewUnrepairableOrder(
        long repairOrderId,
        ReviewBusinessInventoryDto input,
        CancellationToken cancellationToken)
    {
        var command = new ReviewUnrepairableOrderCommand(repairOrderId, input);
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpGet("returns")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,ACCOUNTANT,WAREHOUSE_STAFF,STAFF,REPAIR_TECHNICIAN")]
    public async Task<IActionResult> Returns(CancellationToken cancellationToken)
    {
        var query = new GetCustomerReturnsQuery();
        var result = await sender.Send(query, cancellationToken);
        return MapResponse(result);
    }

    [HttpPost("returns")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,ACCOUNTANT")]
    public async Task<IActionResult> RequestReturn(
        CreateCustomerReturnDto input,
        CancellationToken cancellationToken)
    {
        var command = new RequestCustomerReturnCommand(input);
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpPost("returns/{id:long}/receive")]
    [Authorize(Roles = "WAREHOUSE_STAFF,STAFF,ADMIN")]
    public async Task<IActionResult> ReceiveReturn(
        long id,
        ReceiveCustomerReturnDto input,
        CancellationToken cancellationToken)
    {
        var command = new ReceiveCustomerReturnCommand(id, input);
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpPost("returns/{id:long}/inspect")]
    [Authorize(Roles = "REPAIR_TECHNICIAN,ADMIN")]
    public async Task<IActionResult> InspectReturn(
        long id,
        InspectCustomerReturnDto input,
        CancellationToken cancellationToken)
    {
        var command = new InspectCustomerReturnCommand(id, input);
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpGet("stocktakes")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,WAREHOUSE_STAFF,STAFF")]
    public async Task<IActionResult> Stocktakes(CancellationToken cancellationToken)
    {
        var query = new GetStocktakesQuery(User.IsInRole("BUSINESS_OWNER") || User.IsInRole("ADMIN"));
        var result = await sender.Send(query, cancellationToken);
        return MapResponse(result);
    }

    [HttpPost("stocktakes")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public async Task<IActionResult> CreateStocktake(CreateStocktakeDto input, CancellationToken cancellationToken)
    {
        var command = new CreateStocktakeCommand(input);
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpPost("stocktakes/{id:long}/submit")]
    [Authorize(Roles = "WAREHOUSE_STAFF,STAFF,ADMIN")]
    public async Task<IActionResult> SubmitCount(
        long id,
        List<StocktakeCountDto> input,
        CancellationToken cancellationToken)
    {
        var command = new SubmitStocktakeCountCommand(id, input, User.IsInRole("ADMIN"));
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpPost("stocktakes/{id:long}/review")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public async Task<IActionResult> ReviewCount(
        long id,
        ReviewBusinessInventoryDto input,
        CancellationToken cancellationToken)
    {
        var command = new ReviewStocktakeCountCommand(id, input);
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    private bool CanAssessOthers()
    {
        return User.IsInRole("ADMIN")
            || User.IsInRole("BUSINESS_OWNER")
            || User.IsInRole("MANAGER")
            || User.IsInRole("WAREHOUSE_MANAGER");
    }

    private IActionResult MapResponse(Result<BusinessInventoryResponseDto> result)
    {
        if (result.IsSuccess)
        {
            if (result.Data!.IsEmpty)
            {
                return Ok();
            }

            return Ok(result.Data.Value);
        }

        return result.StatusCode switch
        {
            400 => BadRequest(result.Error),
            401 => Unauthorized(result.Error),
            403 => Forbid(),
            404 => NotFound(),
            409 => Conflict(result.Error),
            _ => StatusCode(result.StatusCode, result.Error)
        };
    }
}
