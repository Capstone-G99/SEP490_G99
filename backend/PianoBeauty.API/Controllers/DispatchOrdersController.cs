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
    public async Task<IActionResult> ConfirmRefundItems(long id, ConfirmDispatchRefundDto input, CancellationToken ct) =>
        Map(await sender.Send(new ConfirmDispatchRefundCommand(id, input, Actor()), ct));

    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken ct) =>
        Map(await sender.Send(new GetDispatchOrdersQuery(Actor()), ct));

    [HttpPut("{id:long}")]
    public async Task<IActionResult> Update(long id, UpdateDispatchOrderDto input, CancellationToken ct)
    {
        if ((input.PaymentStatus != null || input.DepositAmount.HasValue)
            && !new[] { "BUSINESS_OWNER", "ADMIN", "MANAGER", "WAREHOUSE_MANAGER", "ACCOUNTANT", "SALE_STAFF", "SALE" }
                .Any(User.IsInRole)) return Forbid();
        return Map(await sender.Send(new UpdateDispatchOrderCommand(id, input, Actor()), ct));
    }

    [HttpGet("{id:long}/invoice-export")]
    public async Task<IActionResult> ExportInvoice(long id, CancellationToken ct, [FromQuery] bool includeSellerDetails = false) =>
        Map(await sender.Send(new ExportDispatchInvoiceQuery(id, includeSellerDetails, Actor()), ct));

    [HttpPost("{id:long}/onsite-liquidation")]
    [Authorize(Roles = "REPAIR_TECHNICIAN,TECHNICIAN")]
    public async Task<IActionResult> StoreOnSiteFailure(long id, StoreOnSiteFailureDto input, CancellationToken ct) =>
        Map(await sender.Send(new StoreOnSiteFailureCommand(id, input, Actor()), ct));

    [HttpGet("{id:long}/return-tasks")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,WAREHOUSE_STAFF,STAFF")]
    public async Task<IActionResult> GetReturnTasks(long id, CancellationToken ct) =>
        Map(await sender.Send(new GetDispatchReturnTasksQuery(id, Actor()), ct));

    [HttpPost("{id:long}/return-arrived")]
    [Authorize(Roles = "SALE_STAFF,SALE")]
    public async Task<IActionResult> ConfirmReturnArrival(long id, ConfirmDispatchReturnArrivalDto input, CancellationToken ct) =>
        Map(await sender.Send(new ConfirmDispatchReturnArrivalCommand(id, input, Actor()), ct));

    [HttpPost("{id:long}/assign-return")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public async Task<IActionResult> AssignReturnedRepair(long id, AssignDispatchReturnDto input, CancellationToken ct) =>
        Map(await sender.Send(new AssignDispatchReturnCommand(id, input, Actor()), ct));

    [HttpPost("{id:long}/store-return")]
    [Authorize(Roles = "WAREHOUSE_STAFF,STAFF")]
    public async Task<IActionResult> StoreReturnedRepair(long id, StoreDispatchReturnDto input, CancellationToken ct) =>
        Map(await sender.Send(new StoreDispatchReturnCommand(id, input, Actor()), ct));

    [HttpPost("{id:long}/warranty")]
    [Authorize(Roles = "SALE_STAFF,SALE")]
    public async Task<IActionResult> CreateWarranty(long id, CreateDispatchWarrantyDto input, CancellationToken ct) =>
        Map(await sender.Send(new CreateDispatchWarrantyCommand(id, input, Actor()), ct));

    [HttpPost("{id:long}/warranty/{requestId}/report")]
    [Authorize(Roles = "REPAIR_TECHNICIAN,TECHNICIAN")]
    public async Task<IActionResult> ReportWarranty(long id, string requestId, ReportDispatchWarrantyDto input, CancellationToken ct) =>
        Map(await sender.Send(new ReportDispatchWarrantyCommand(id, requestId, input, Actor()), ct));

    private DispatchOrderActorDto Actor()
    {
        var roles = new[] { "BUSINESS_OWNER", "ADMIN", "MANAGER", "WAREHOUSE_MANAGER", "WAREHOUSE_STAFF", "STAFF",
            "ACCOUNTANT", "REPAIR_TECHNICIAN", "TECHNICIAN", "SALE_STAFF", "SALE" }
            .Where(User.IsInRole).ToArray();
        return new(roles, User.Identity?.Name ?? "Người dùng");
    }

    private IActionResult Map(PianoBeauty.Application.Common.Models.Result<DispatchOrderResponseDto> result)
    {
        if (!result.IsSuccess) return result.StatusCode switch
        {
            400 => BadRequest(result.Error),
            401 => Unauthorized(result.Error),
            403 => Forbid(),
            404 => NotFound(),
            409 => Conflict(result.Error),
            _ => StatusCode(result.StatusCode, result.Error)
        };
        var response = result.Data!;
        if (response.FileContents != null)
            return File(response.FileContents, response.ContentType!, response.FileDownloadName);
        if (result.StatusCode == 204) return NoContent();
        if (result.StatusCode == 200) return response.IsEmpty ? Ok() : Ok(response.Value);
        return StatusCode(result.StatusCode, response.Value);
    }
}
