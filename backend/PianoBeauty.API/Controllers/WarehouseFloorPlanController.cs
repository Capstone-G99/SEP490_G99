using MediatR;
using PianoBeauty.Application.Features.WarehouseFloorPlan;
using PianoBeauty.Application.Features.Inventory.DTOs;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/warehouse-floor-plan")]
[PermissionAuthorize(PermissionCodes.MasterDataRead)]
public sealed class WarehouseFloorPlanController(ISender sender) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken cancellationToken)
    {
        var query = new GetWarehouseFloorPlanQuery();
        var result = await sender.Send(query, cancellationToken);
        return result.ToActionResult();
    }

    [HttpPut]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [RequestSizeLimit(2_000_000)]
    public async Task<IActionResult> Save(WarehouseFloorPlanDocument document, CancellationToken cancellationToken)
    {
        var command = new SaveWarehouseFloorPlanCommand(document);
        var result = await sender.Send(command, cancellationToken);
        return result.ToActionResult();
    }
}
