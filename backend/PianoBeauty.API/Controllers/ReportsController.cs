using MediatR;
using PianoBeauty.Application.Features.Reports;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/reports")]
[Authorize]
public sealed class ReportsController(ISender sender) : ControllerBase
{
    [HttpGet("inventory-summary")]
    public async Task<IActionResult> GetInventorySummary(
        [FromQuery] DateTime from,
        [FromQuery] DateTime to,
        [FromQuery] string groupBy = "day",
        CancellationToken cancellationToken = default)
    {
        var query = new GetInventorySummaryQuery(from, to, groupBy);
        var result = await sender.Send(query, cancellationToken);
        return result.ToActionResult();
    }
}
