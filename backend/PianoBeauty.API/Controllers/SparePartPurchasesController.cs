using MediatR;
using PianoBeauty.Application.Features.SparePartPurchases;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/spare-part-purchases")]
[Authorize(Roles = "BUSINESS_OWNER")]
public sealed class SparePartPurchasesController(ISender sender) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> List(CancellationToken cancellationToken, [FromQuery] long? receiptId = null)
    {
        var query = new GetSparePartPurchasesQuery(receiptId);
        var result = await sender.Send(query, cancellationToken);
        return result.ToStatusResult();
    }

    [HttpGet("count")]
    public async Task<IActionResult> Count(CancellationToken cancellationToken)
    {
        var query = new CountSparePartPurchasesQuery();
        var result = await sender.Send(query, cancellationToken);
        return result.ToStatusResult();
    }

    [HttpGet("lots")]
    public async Task<IActionResult> Lots(CancellationToken cancellationToken)
    {
        var query = new GetPurchasedLotsQuery();
        var result = await sender.Send(query, cancellationToken);
        return result.ToStatusResult();
    }

    [HttpPost]
    public async Task<IActionResult> Receive(PurchaseInput input, CancellationToken cancellationToken)
    {
        var command = new ReceiveSparePartPurchaseCommand(input);
        var result = await sender.Send(command, cancellationToken);
        return result.ToStatusResult();
    }
}
