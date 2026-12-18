using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.Roles.Commands;
using PianoBeauty.Application.Features.Roles.DTOs;
using PianoBeauty.Application.Features.Roles.Queries;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/roles")]
[PermissionAuthorize(PermissionCodes.RoleManage)]
public sealed class RolesController : ControllerBase
{
    private readonly IMediator _mediator;

    public RolesController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<RoleDetailDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new GetAllRolesQuery(), cancellationToken);
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error, "ROLE_ERROR"));
    }

    [HttpGet("{id:long}")]
    [ProducesResponseType(typeof(RoleDetailDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetById(long id, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new GetRoleByIdQuery(id), cancellationToken);
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error, "ROLE_ERROR"));
    }

    [HttpPost]
    [ProducesResponseType(typeof(RoleDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> Create(
        [FromBody] CreateRoleDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new CreateRoleCommand(dto), cancellationToken);
        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : StatusCode(result.StatusCode, Error(result.Error, "ROLE_ERROR"));
    }

    [HttpPut("{id:long}")]
    [ProducesResponseType(typeof(RoleDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> Update(
        long id,
        [FromBody] UpdateRoleDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new UpdateRoleCommand(id, dto), cancellationToken);
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error, "ROLE_ERROR"));
    }

    [HttpDelete("{id:long}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(long id, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new DeleteRoleCommand(id), cancellationToken);
        return result.IsSuccess
            ? NoContent()
            : StatusCode(result.StatusCode, Error(result.Error, "ROLE_ERROR"));
    }

    [HttpPatch("{id:long}/permissions")]
    [ProducesResponseType(typeof(RoleDetailDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdatePermissions(
        long id,
        [FromBody] UpdateRolePermissionsDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(
            new UpdateRolePermissionsCommand(id, dto),
            cancellationToken);

        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error, "ROLE_ERROR"));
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
