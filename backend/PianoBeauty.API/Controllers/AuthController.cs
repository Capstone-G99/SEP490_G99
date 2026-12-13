using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.Application.Features.Authentication.Commands;
using PianoBeauty.Application.Features.Authentication.DTOs;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Users.DTOs;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/auth")]
[Authorize]
public sealed class AuthController : ControllerBase
{
    private readonly IMediator _mediator;
    private readonly ICurrentUserService _currentUser;
    private readonly IUserRepository _users;
    private readonly ISecurityActivityLog _securityActivity;

    public AuthController(IMediator mediator, ICurrentUserService currentUser, IUserRepository users, ISecurityActivityLog securityActivity)
    {
        _mediator = mediator;
        _currentUser = currentUser;
        _users = users;
        _securityActivity = securityActivity;
    }

    [HttpGet("activity")]
    public async Task<IActionResult> GetActivity(CancellationToken cancellationToken)
    {
        if (_currentUser.UserId is not long userId) return Unauthorized();
        return Ok(await _securityActivity.GetOwnAsync(userId, cancellationToken));
    }

    [HttpGet("me")]
    [ProducesResponseType(typeof(UserDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetMe(CancellationToken cancellationToken)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.UserId is null)
            return Unauthorized();

        var user = await _users.GetByIdAsync(_currentUser.UserId.Value, cancellationToken);
        return user is null
            ? NotFound(new { error = new { code = "AUTH_ERROR", message = "Không tìm thấy người dùng" } })
            : Ok(UserMappings.ToDto(user));
    }

    [HttpPut("me")]
    [ProducesResponseType(typeof(UserDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdateMe(
        [FromBody] UpdateOwnProfileDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new UpdateOwnProfileCommand(dto), cancellationToken);
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "PROFILE_ERROR", message = result.Error } });
    }

    [HttpPost("change-password")]
    public async Task<IActionResult> ChangePassword(
        [FromBody] ChangeOwnPasswordDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new ChangeOwnPasswordCommand(dto), cancellationToken);
        if (result.IsSuccess && _currentUser.UserId is long actorId)
            await _securityActivity.RecordAsync(actorId, "PasswordChange.Success", cancellationToken);
        return result.IsSuccess
            ? Ok(new { message = "Đổi mật khẩu thành công" })
            : StatusCode(result.StatusCode, new { error = new { code = "PASSWORD_ERROR", message = result.Error } });
    }

    [AllowAnonymous]
    [HttpPost("login")]
    [ProducesResponseType(typeof(LoginResponseDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> Login(
        [FromBody] LoginRequestDto dto,
        CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(
            new LoginCommand(dto),
            cancellationToken);

        var account = result.IsSuccess || string.IsNullOrWhiteSpace(dto.Email) ? null : await _users.GetByEmailAsync(dto.Email.Trim().ToLowerInvariant(), cancellationToken);
        await _securityActivity.RecordAsync(result.IsSuccess ? result.Data!.User.Id : account?.UserId ?? 0,
            result.IsSuccess ? "Login.Success" : "Login.Failure", cancellationToken);

        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "AUTH_ERROR",
                    message = result.Error
                }
            });
    }
    [AllowAnonymous]
    [HttpPost("forgot-password")]
    public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordRequestDto dto, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new RequestPasswordResetCommand(dto.Email), cancellationToken);
        return result.IsSuccess ? Ok(result.Data) : StatusCode(result.StatusCode, result.Error);
    }

    [AllowAnonymous]
    [HttpPost("reset-password")]
    public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordDto dto, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new ResetPasswordWithTokenCommand(dto), cancellationToken);
        return result.IsSuccess
            ? Ok(new { message = "Đặt lại mật khẩu thành công" })
            : StatusCode(result.StatusCode, new { error = new { code = "RESET_PASSWORD_ERROR", message = result.Error } });
    }
}
