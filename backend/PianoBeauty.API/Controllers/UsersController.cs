using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.Users.Commands;
using PianoBeauty.Application.Features.Users.DTOs;
using PianoBeauty.Application.Features.Users.Queries;
using PianoBeauty.Application.Features.Authentication.Commands;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/users")]
[Microsoft.AspNetCore.Authorization.Authorize]
public sealed class UsersController : ControllerBase
{
    private readonly IMediator _mediator;

    public UsersController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<UserDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll(
        [FromQuery] string? status = null,
        [FromQuery] string? role = null,
        [FromQuery] string? q = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var result = await _mediator.Send(
            new GetAllUsersQuery(status, role, q, page, pageSize),
            cancellationToken);

        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error, "USER_ERROR"));
    }

    [HttpGet("{id:long}")]
    [ProducesResponseType(typeof(UserDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetById(long id, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new GetUserByIdQuery(id), cancellationToken);
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error, "USER_ERROR"));
    }

    [HttpPost]
    [PermissionAuthorize(PermissionCodes.UserManage)]
    [ProducesResponseType(typeof(UserDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> Create(
        [FromBody] CreateUserDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new CreateUserCommand(dto), cancellationToken);
        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : StatusCode(result.StatusCode, Error(result.Error, "USER_ERROR"));
    }

    [HttpPut("{id:long}")]
    [PermissionAuthorize(PermissionCodes.UserManage)]
    [ProducesResponseType(typeof(UserDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> Update(
        long id,
        [FromBody] UpdateUserDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new UpdateUserCommand(id, dto), cancellationToken);
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error, "USER_ERROR"));
    }

    [HttpDelete("{id:long}")]
    [PermissionAuthorize(PermissionCodes.UserManage)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Deactivate(long id, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new DeleteUserCommand(id), cancellationToken);
        return result.IsSuccess
            ? NoContent()
            : StatusCode(result.StatusCode, Error(result.Error, "USER_ERROR"));
    }

    [HttpPost("{id:long}/unlock")]
    [PermissionAuthorize(PermissionCodes.UserManage)]
    [ProducesResponseType(typeof(UserDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> Unlock(long id, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new UnlockUserCommand(id), cancellationToken);
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error, "USER_ERROR"));
    }

    [HttpPost("{id:long}/roles")]
    [PermissionAuthorize(PermissionCodes.UserManage)]
    [ProducesResponseType(typeof(UserDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> AssignRole(
        long id,
        [FromBody] AssignUserRoleDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(
            new AssignUserRoleCommand(id, dto),
            cancellationToken);

        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, Error(result.Error, "USER_ERROR"));
    }

    [HttpGet("password-reset-requests")]
    [PermissionAuthorize(PermissionCodes.UserManage)]
    public async Task<IActionResult> GetPasswordResetRequests(CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new GetPasswordResetRequestsQuery(), cancellationToken);
        return result.IsSuccess ? Ok(result.Data) : StatusCode(result.StatusCode, Error(result.Error, "PASSWORD_RESET_ERROR"));
    }

    [HttpPost("password-reset-requests/{id:long}/approve")]
    [PermissionAuthorize(PermissionCodes.UserManage)]
    public async Task<IActionResult> ApprovePasswordReset(long id, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new ApprovePasswordResetRequestCommand(id), cancellationToken);
        return result.IsSuccess ? Ok(new
        {
            message = "Đã phê duyệt. Email chứa liên kết đặt lại mật khẩu đã được đưa vào hàng đợi gửi."
        }) : StatusCode(result.StatusCode, Error(result.Error, "PASSWORD_RESET_ERROR"));
    }

    [HttpPost("password-reset-requests/{id:long}/reject")]
    [PermissionAuthorize(PermissionCodes.UserManage)]
    public async Task<IActionResult> RejectPasswordReset(long id, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new RejectPasswordResetRequestCommand(id), cancellationToken);
        return result.IsSuccess ? Ok(new
        {
            message = "Đã từ chối yêu cầu"
        }) : StatusCode(result.StatusCode, Error(result.Error, "PASSWORD_RESET_ERROR"));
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
