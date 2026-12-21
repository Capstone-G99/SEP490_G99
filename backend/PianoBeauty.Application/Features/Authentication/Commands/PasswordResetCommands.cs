using System.Security.Cryptography;
using System.Text;
using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Authentication.Commands;

public sealed record PasswordResetRequestResponse(string Message, bool RequiresAdminApproval);
public sealed record PasswordResetRequestDto(
    long RequestId,
    long UserId,
    string Username,
    string FullName,
    string Email,
    string Role,
        DateTime RequestedAt,
        string Status,
        DateTime? ProcessedAt,
        string? ProcessedBy);
public sealed record ResetPasswordDto(string Token, string NewPassword);
public sealed record RequestPasswordResetCommand(string Email) : IRequest<Result<PasswordResetRequestResponse>>;

public sealed class RequestPasswordResetCommandHandler : IRequestHandler<RequestPasswordResetCommand, Result<PasswordResetRequestResponse>>
{
    private readonly IUserRepository _users;
    private readonly IPasswordResetRequestRepository _requests;
    private readonly IEmailService _email;
    public RequestPasswordResetCommandHandler(
        IUserRepository users,
        IPasswordResetRequestRepository requests,
        IEmailService email)
    {
        _users = users;
        _requests = requests;
        _email = email;
    }

    public async Task<Result<PasswordResetRequestResponse>> Handle(RequestPasswordResetCommand command, CancellationToken ct)
    {
        var user = await _users.GetByEmailAsync(command.Email.Trim().ToLowerInvariant(), ct);
        const string genericMessage = "Nếu email hợp lệ, hướng dẫn khôi phục mật khẩu sẽ được xử lý.";
        if (user is null || !user.IsActive)
        {
            return Result<PasswordResetRequestResponse>.Success(new(genericMessage, false));
        }

        var now = DateTime.UtcNow;
        if (string.Equals(user.Role.RoleCode, "ADMIN", StringComparison.OrdinalIgnoreCase))
        {
            var item = NewRequest(user.UserId, now, PasswordResetRequestStatuses.Approved);
            item.ProcessedAt = now;
            var token = PasswordResetToken.Issue(item, now);
            await _requests.AddAsync(item, ct);
            await _email.SendPasswordResetLinkAsync(user.Email!, user.FullName, token, item.TokenExpiresAt!.Value, ct);
            return Result<PasswordResetRequestResponse>.Success(new(genericMessage, false));
        }
        if (await _requests.GetPendingByUserIdAsync(user.UserId, ct) is null)
        {
            await _requests.AddAsync(NewRequest(user.UserId, now, PasswordResetRequestStatuses.Pending), ct);
        }

        return Result<PasswordResetRequestResponse>.Success(new("Yêu cầu đã được gửi và đang chờ Admin phê duyệt.", true));
    }

    private static PasswordResetRequest NewRequest(long userId, DateTime now, string status)
    {
        return new()
        {
            UserId = userId,
            Status = status,
            RequestedAt = now
        };
    }
}

public sealed class RequestPasswordResetCommandValidator : AbstractValidator<RequestPasswordResetCommand>
{
    public RequestPasswordResetCommandValidator() => RuleFor(x => x.Email).NotEmpty().EmailAddress().MaximumLength(255);
}

public sealed record GetPasswordResetRequestsQuery : IRequest<Result<IReadOnlyList<PasswordResetRequestDto>>>;
public sealed class GetPasswordResetRequestsQueryHandler : IRequestHandler<GetPasswordResetRequestsQuery, Result<IReadOnlyList<PasswordResetRequestDto>>>
{
    private readonly IPasswordResetRequestRepository _requests;
    public GetPasswordResetRequestsQueryHandler(IPasswordResetRequestRepository requests) => _requests = requests;
    public async Task<Result<IReadOnlyList<PasswordResetRequestDto>>> Handle(GetPasswordResetRequestsQuery query, CancellationToken ct)
    {
        var requests = await _requests.GetAllAsync(ct);
        var items = requests
            .Select(x => new PasswordResetRequestDto(
            x.PasswordResetRequestId,
            x.UserId,
            x.User.Username,
            x.User.FullName,
                x.User.Email ?? "",
                x.User.Role.RoleName,
                x.RequestedAt,
                x.Status,
            x.ProcessedAt,
                x.ProcessedByUser?.FullName))
                .ToList();
        return Result<IReadOnlyList<PasswordResetRequestDto>>.Success(items);
    }
}

public sealed record ApprovePasswordResetRequestCommand(long RequestId) : IRequest<Result<bool>>;
public sealed class ApprovePasswordResetRequestCommandHandler : IRequestHandler<ApprovePasswordResetRequestCommand, Result<bool>>
{
    private readonly IPasswordResetRequestRepository _requests;
    private readonly ICurrentUserService _currentUser;
    private readonly IPasswordResetEmailQueue _emails;
    public ApprovePasswordResetRequestCommandHandler(
        IPasswordResetRequestRepository requests,
        ICurrentUserService currentUser,
        IPasswordResetEmailQueue emails)
    {
        _requests = requests;
        _currentUser = currentUser;
        _emails = emails;
    }
    public async Task<Result<bool>> Handle(ApprovePasswordResetRequestCommand command, CancellationToken ct)
    {
        var item = await _requests.GetByIdAsync(command.RequestId, ct);
        if (item is null)
        {
            return Result<bool>.Failure("Không tìm thấy yêu cầu", 404);
        }

        if (item.Status != PasswordResetRequestStatuses.Pending)
        {
            return Result<bool>.Failure("Yêu cầu không còn ở trạng thái chờ duyệt", 409);
        }

        if (string.IsNullOrWhiteSpace(item.User.Email))
        {
            return Result<bool>.Failure("Người dùng chưa có email", 400);
        }

        var now = DateTime.UtcNow;
        var token = PasswordResetToken.Issue(item, now);
        item.Status = PasswordResetRequestStatuses.Approved;
        item.ProcessedAt = now;
        item.ProcessedByUserId = _currentUser.UserId;
        await _requests.UpdateAsync(item, ct);
        _emails.Enqueue(command.RequestId, item.User.Email, item.User.FullName, token, item.TokenExpiresAt!.Value);
        return Result<bool>.Success(true);
    }
}

public sealed record RejectPasswordResetRequestCommand(long RequestId) : IRequest<Result<bool>>;
public sealed class RejectPasswordResetRequestCommandHandler : IRequestHandler<RejectPasswordResetRequestCommand, Result<bool>>
{
    private readonly IPasswordResetRequestRepository _requests;
    private readonly ICurrentUserService _currentUser;
    public RejectPasswordResetRequestCommandHandler(IPasswordResetRequestRepository requests, ICurrentUserService currentUser)
    {
        _requests = requests;
        _currentUser = currentUser;
    }
    public async Task<Result<bool>> Handle(RejectPasswordResetRequestCommand command, CancellationToken ct)
    {
        var item = await _requests.GetByIdAsync(command.RequestId, ct);
        if (item is null)
        {
            return Result<bool>.Failure("Không tìm thấy yêu cầu", 404);
        }

        if (item.Status != PasswordResetRequestStatuses.Pending)
        {
            return Result<bool>.Failure("Yêu cầu không còn ở trạng thái chờ duyệt", 409);
        }

        item.Status = PasswordResetRequestStatuses.Rejected;
        item.ProcessedAt = DateTime.UtcNow;
        item.ProcessedByUserId = _currentUser.UserId;
        await _requests.UpdateAsync(item, ct);
        return Result<bool>.Success(true);
    }
}

public sealed record ResetPasswordWithTokenCommand(ResetPasswordDto Dto) : IRequest<Result<bool>>;
public sealed class ResetPasswordWithTokenCommandHandler : IRequestHandler<ResetPasswordWithTokenCommand, Result<bool>>
{
    private readonly IPasswordResetRequestRepository _requests;
    private readonly IUserRepository _users;
    private readonly IPasswordHasher _hasher;
    public ResetPasswordWithTokenCommandHandler(
        IPasswordResetRequestRepository requests,
        IUserRepository users,
        IPasswordHasher hasher)
    {
        _requests = requests;
        _users = users;
        _hasher = hasher;
    }
    public async Task<Result<bool>> Handle(ResetPasswordWithTokenCommand command, CancellationToken ct)
    {
        var item = await _requests.GetByTokenHashAsync(PasswordResetToken.Hash(command.Dto.Token), ct);
        if (item is null || item.Status != PasswordResetRequestStatuses.Approved || item.TokenUsedAt.HasValue ||
            !item.TokenExpiresAt.HasValue || item.TokenExpiresAt <= DateTime.UtcNow)
        {
            return Result<bool>.Failure("Liên kết không hợp lệ, đã hết hạn hoặc đã được sử dụng", 400);
        }

        item.User.PasswordHash = _hasher.Hash(command.Dto.NewPassword);
        item.TokenUsedAt = DateTime.UtcNow;
        item.Status = PasswordResetRequestStatuses.Completed;
        await _users.UpdateAsync(item.User, ct);
        await _requests.UpdateAsync(item, ct);
        return Result<bool>.Success(true);
    }
}

public sealed class ResetPasswordWithTokenCommandValidator : AbstractValidator<ResetPasswordWithTokenCommand>
{
    public ResetPasswordWithTokenCommandValidator()
    {
        RuleFor(x => x.Dto.Token).NotEmpty();
        RuleFor(x => x.Dto.NewPassword).MinimumLength(8).Matches("[A-Z]").Matches("[a-z]").Matches("[0-9]");
    }
}

internal static class PasswordResetToken
{
    public static string Issue(PasswordResetRequest request, DateTime now)
    {
        var token = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
        request.TokenHash = Hash(token);
        request.TokenExpiresAt = now.AddMinutes(10);
        request.TokenUsedAt = null;
        return token;
    }
    public static string Hash(string token)
    {
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
    }
}
