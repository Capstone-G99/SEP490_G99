using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.Permissions.Commands;
using PianoBeauty.Application.Features.Permissions.DTOs;
using PianoBeauty.Application.Features.Permissions.Queries;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/permissions")]
[PermissionAuthorize(PermissionCodes.PermissionManage)]
public sealed class PermissionsController : ControllerBase
{
    private readonly IMediator _mediator;

    public PermissionsController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<PermissionDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new GetAllPermissionsQuery(), cancellationToken);
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error, "PERMISSION_ERROR"));
    }

    [HttpGet("{id:long}")]
    [ProducesResponseType(typeof(PermissionDetailDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetById(long id, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new GetPermissionByIdQuery(id), cancellationToken);
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error, "PERMISSION_ERROR"));
    }

    [HttpPost]
    [ProducesResponseType(typeof(PermissionDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> Create(
        [FromBody] CreatePermissionDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new CreatePermissionCommand(dto), cancellationToken);
        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : StatusCode(result.StatusCode, Error(result.Error, "PERMISSION_ERROR"));
    }

    [HttpPut("{id:long}")]
    [ProducesResponseType(typeof(PermissionDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> Update(
        long id,
        [FromBody] UpdatePermissionDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(
            new UpdatePermissionCommand(id, dto),
            cancellationToken);

        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error, "PERMISSION_ERROR"));
    }

    [HttpDelete("{id:long}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(long id, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new DeletePermissionCommand(id), cancellationToken);
        return result.IsSuccess
            ? NoContent()
            : StatusCode(result.StatusCode, Error(result.Error, "PERMISSION_ERROR"));
    }

    [HttpPatch("groups/{groupCode}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> AssignGroup(
        string groupCode,
        [FromBody] AssignPermissionGroupDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new AssignPermissionGroupCommand(groupCode, dto), cancellationToken);
        return result.IsSuccess
            ? NoContent()
            : StatusCode(result.StatusCode, Error(result.Error, "PERMISSION_GROUP_ERROR"));
    }

    private static object Error(string? message, string code)
    {
        return new
        {
            error = new
            {
                code,
                message
            }
        };
    }
}
