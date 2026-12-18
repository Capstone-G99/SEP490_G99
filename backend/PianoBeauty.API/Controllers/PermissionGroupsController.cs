using MediatR;
using PianoBeauty.Application.Features.PermissionGroups;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/permission-groups")]
[PermissionAuthorize(PermissionCodes.PermissionManage)]
public sealed class PermissionGroupsController(ISender sender) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken)
    {
        var query = new GetPermissionGroupsQuery();
        var result = await sender.Send(query, cancellationToken);
        return result.ToActionResult();
    }

    [HttpPost]
    public async Task<IActionResult> Create(
        [FromBody] PermissionGroupRequest request,
        CancellationToken cancellationToken)
    {
        var command = new CreatePermissionGroupCommand(request);
        var result = await sender.Send(command, cancellationToken);
        return result.ToActionResult();
    }

    [HttpPut("{id:long}")]
    public async Task<IActionResult> Update(
        long id,
        [FromBody] PermissionGroupRequest request,
        CancellationToken cancellationToken)
    {
        var command = new UpdatePermissionGroupCommand(id, request);
        var result = await sender.Send(command, cancellationToken);
        return result.ToActionResult();
    }

    [HttpDelete("{id:long}")]
    public async Task<IActionResult> Delete(long id, CancellationToken cancellationToken)
    {
        var command = new DeletePermissionGroupCommand(id);
        var result = await sender.Send(command, cancellationToken);
        return result.ToActionResult();
    }
}
