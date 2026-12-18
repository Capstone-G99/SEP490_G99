using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.Repairs.DTOs;
using PianoBeauty.Application.Features.Repairs.Queries;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/repair-costs")]
[PermissionAuthorize(PermissionCodes.RepairRead)]
public sealed class RepairCostsController : ControllerBase
{
    private readonly IMediator _mediator;

    public RepairCostsController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet("repair-orders/{repairOrderId:long}")]
    [ProducesResponseType(typeof(RepairCostSummaryDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetByRepairOrder(
        long repairOrderId,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(
            new GetRepairCostSummaryQuery(RepairOrderId: repairOrderId),
            cancellationToken);

        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpGet("instruments/{instrumentId:long}")]
    [ProducesResponseType(typeof(RepairCostSummaryDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetByInstrument(
        long instrumentId,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(
            new GetRepairCostSummaryQuery(InstrumentId: instrumentId),
            cancellationToken);

        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error));
    }

    private static object Error(string? message)
    {
        return new
        {
            error = new
            {
                code = "REPAIR_COST_ERROR",
                message
            }
        };
    }
}
