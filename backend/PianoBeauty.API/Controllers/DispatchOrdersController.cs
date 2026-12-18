using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Inventory.Queries;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/dispatch-orders")]
[Authorize(Roles = "BUSINESS_OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,WAREHOUSE_STAFF,STAFF,ACCOUNTANT,REPAIR_TECHNICIAN,TECHNICIAN,SALE_STAFF,SALE")]
public sealed class DispatchOrdersController(ISender sender) : ControllerBase
{
    [NonAction]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,ACCOUNTANT,SALE_STAFF,SALE")]
    public async Task<IActionResult> ConfirmRefundItems(
        long id,
        ConfirmDispatchRefundDto input,
        CancellationToken cancellationToken)
    {
        var command = new ConfirmDispatchRefundCommand(id, input, GetActor());
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken)
    {
        var query = new GetDispatchOrdersQuery(GetActor());
        var result = await sender.Send(query, cancellationToken);
        return MapResponse(result);
    }

    [HttpPut("{id:long}")]
    public async Task<IActionResult> Update(
        long id,
        UpdateDispatchOrderDto input,
        CancellationToken cancellationToken)
    {
        if ((input.PaymentStatus != null || input.DepositAmount.HasValue)
            && !new[] { "BUSINESS_OWNER", "ADMIN", "MANAGER", "WAREHOUSE_MANAGER", "ACCOUNTANT", "SALE_STAFF", "SALE" }
                .Any(User.IsInRole))
        {
            return Forbid();
        }

        var command = new UpdateDispatchOrderCommand(id, input, GetActor());
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpGet("{id:long}/invoice-export")]
    public async Task<IActionResult> ExportInvoice(
        long id,
        CancellationToken cancellationToken,
        [FromQuery] bool includeSellerDetails = false)
    {
        var query = new ExportDispatchInvoiceQuery(id, includeSellerDetails, GetActor());
        var result = await sender.Send(query, cancellationToken);
        return MapResponse(result);
    }

    [HttpPost("{id:long}/onsite-liquidation")]
    [Authorize(Roles = "REPAIR_TECHNICIAN,TECHNICIAN")]
    public async Task<IActionResult> StoreOnSiteFailure(
        long id,
        StoreOnSiteFailureDto input,
        CancellationToken cancellationToken)
    {
        var command = new StoreOnSiteFailureCommand(id, input, GetActor());
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpGet("{id:long}/return-tasks")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,WAREHOUSE_STAFF,STAFF")]
    public async Task<IActionResult> GetReturnTasks(long id, CancellationToken cancellationToken)
    {
        var query = new GetDispatchReturnTasksQuery(id, GetActor());
        var result = await sender.Send(query, cancellationToken);
        return MapResponse(result);
    }

    [HttpPost("{id:long}/return-arrived")]
    [Authorize(Roles = "SALE_STAFF,SALE")]
    public async Task<IActionResult> ConfirmReturnArrival(
        long id,
        ConfirmDispatchReturnArrivalDto input,
        CancellationToken cancellationToken)
    {
        var command = new ConfirmDispatchReturnArrivalCommand(id, input, GetActor());
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpPost("{id:long}/assign-return")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public async Task<IActionResult> AssignReturnedRepair(
        long id,
        AssignDispatchReturnDto input,
        CancellationToken cancellationToken)
    {
        var command = new AssignDispatchReturnCommand(id, input, GetActor());
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpPost("{id:long}/store-return")]
    [Authorize(Roles = "WAREHOUSE_STAFF,STAFF")]
    public async Task<IActionResult> StoreReturnedRepair(
        long id,
        StoreDispatchReturnDto input,
        CancellationToken cancellationToken)
    {
        var command = new StoreDispatchReturnCommand(id, input, GetActor());
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpPost("{id:long}/warranty")]
    [Authorize(Roles = "SALE_STAFF,SALE")]
    public async Task<IActionResult> CreateWarranty(
        long id,
        CreateDispatchWarrantyDto input,
        CancellationToken cancellationToken)
    {
        var command = new CreateDispatchWarrantyCommand(id, input, GetActor());
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    [HttpPost("{id:long}/warranty/{requestId}/report")]
    [Authorize(Roles = "REPAIR_TECHNICIAN,TECHNICIAN")]
    public async Task<IActionResult> ReportWarranty(
        long id,
        string requestId,
        ReportDispatchWarrantyDto input,
        CancellationToken cancellationToken)
    {
        var command = new ReportDispatchWarrantyCommand(id, requestId, input, GetActor());
        var result = await sender.Send(command, cancellationToken);
        return MapResponse(result);
    }

    private DispatchOrderActorDto GetActor()
    {
        var roles = new[] { "BUSINESS_OWNER", "ADMIN", "MANAGER", "WAREHOUSE_MANAGER", "WAREHOUSE_STAFF", "STAFF",
            "ACCOUNTANT", "REPAIR_TECHNICIAN", "TECHNICIAN", "SALE_STAFF", "SALE" }
            .Where(User.IsInRole)
                .ToArray();
        return new(roles, User.Identity?.Name ?? "Người dùng");
    }

    private IActionResult MapResponse(PianoBeauty.Application.Common.Models.Result<DispatchOrderResponseDto> result)
    {
        if (!result.IsSuccess)
        {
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

        var response = result.Data!;
        if (response.FileContents != null)
        {
            return File(response.FileContents, response.ContentType!, response.FileDownloadName);
        }

        if (result.StatusCode == 204)
        {
            return NoContent();
        }

        if (result.StatusCode == 200)
        {
            return response.IsEmpty ? Ok() : Ok(response.Value);
        }

        return StatusCode(result.StatusCode, response.Value);
    }
}
