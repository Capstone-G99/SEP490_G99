using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Application.Features.Receiving.Queries;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/receiving/discrepancies")]
[PermissionAuthorize(PermissionCodes.InventoryRead)]
public sealed class ReceivingDiscrepanciesController : ControllerBase
{
    private readonly IMediator _mediator;
    public ReceivingDiscrepanciesController(IMediator mediator) => _mediator = mediator;

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var result = await _mediator.Send(new GetDiscrepancyReportsQuery());
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "DISCREPANCY_ERROR", message = result.Error } });
    }

    [HttpPost("{id:long}/decision")]
    [PermissionAuthorize(PermissionCodes.InventoryAdjustApprove)]
    public async Task<IActionResult> Decide(long id, [FromBody] DecideQuantityDiscrepancyDto dto)
    {
        var result = await _mediator.Send(new DecideQuantityDiscrepancyCommand(id, dto));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "DISCREPANCY_ERROR", message = result.Error } });
    }
}
