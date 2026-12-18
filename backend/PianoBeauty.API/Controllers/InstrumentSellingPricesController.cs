using MediatR;
using PianoBeauty.Application.Features.InstrumentSellingPrices;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore.Storage;
using MySqlConnector;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/instrument-selling-prices")]
[Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
public sealed class InstrumentSellingPricesController(ISender sender) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetPrices(CancellationToken cancellationToken)
    {
        var query = new GetSellingPricesQuery();
        var result = await sender.Send(query, cancellationToken);
        return result.ToActionResult();
    }

    [HttpPut]
    public async Task<IActionResult> SetPrice(PriceInput input, CancellationToken cancellationToken)
    {
        var command = new SetSellingPriceCommand(input);
        var result = await sender.Send(command, cancellationToken);
        return result.ToActionResult();
    }

    [HttpGet("instruments/{instrumentId:long}")]
    public async Task<IActionResult> GetInstrumentPrice(long instrumentId, CancellationToken cancellationToken)
    {
        var query = new GetInstrumentPriceQuery(instrumentId);
        var result = await sender.Send(query, cancellationToken);
        return result.ToActionResult();
    }

    [HttpPut("instruments/{instrumentId:long}")]
    public async Task<IActionResult> SetInstrumentPrice(
        long instrumentId,
        InstrumentPriceInput input,
        CancellationToken cancellationToken)
    {
        var command = new SetInstrumentPriceCommand(instrumentId, input);
        var result = await sender.Send(command, cancellationToken);
        return result.ToActionResult();
    }

    [HttpDelete("instruments/{instrumentId:long}")]
    public async Task<IActionResult> ResetInstrumentPrice(long instrumentId, CancellationToken cancellationToken)
    {
        var command = new ResetInstrumentPriceCommand(instrumentId);
        var result = await sender.Send(command, cancellationToken);
        return result.ToActionResult();
    }
}
