using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Users.DTOs;

namespace PianoBeauty.Application.Features.Users.Queries;

public sealed record GetAllUsersQuery(
    string? Status = null,
    string? Role = null,
    string? Search = null,
    int Page = 1,
    int PageSize = 20) : IRequest<Result<PagedResult<UserDto>>>;

public sealed class GetAllUsersQueryHandler : IRequestHandler<GetAllUsersQuery, Result<PagedResult<UserDto>>>
{
    private readonly IUserRepository _userRepository;

    public GetAllUsersQueryHandler(IUserRepository userRepository)
    {
        _userRepository = userRepository;
    }

    public async Task<Result<PagedResult<UserDto>>> Handle(
        GetAllUsersQuery request,
        CancellationToken cancellationToken)
    {
        var users = await _userRepository.GetAllAsync(cancellationToken);
        IEnumerable<Domain.Entities.User> filteredUsers = users;

        if (!string.IsNullOrWhiteSpace(request.Status))
        {
            var isActive = request.Status.Equals("active", StringComparison.OrdinalIgnoreCase);
            filteredUsers = filteredUsers.Where(user => user.IsActive == isActive);
        }

        if (!string.IsNullOrWhiteSpace(request.Role))
        {
            filteredUsers = filteredUsers.Where(user =>
                user.Role.RoleCode.Equals(request.Role.Trim(), StringComparison.OrdinalIgnoreCase));
        }

        if (!string.IsNullOrWhiteSpace(request.Search))
        {
            var search = request.Search.Trim();
            filteredUsers = filteredUsers.Where(user =>
                user.Username.Contains(search, StringComparison.OrdinalIgnoreCase)
                || (user.Email?.Contains(search, StringComparison.OrdinalIgnoreCase) ?? false)
                || user.FullName.Contains(search, StringComparison.OrdinalIgnoreCase));
        }

        var total = filteredUsers.Count();
        var items = filteredUsers
            .Skip((request.Page - 1) * request.PageSize)
            .Take(request.PageSize)
            .Select(UserMappings.ToDto)
            .ToList();

        return Result<PagedResult<UserDto>>.Success(
            new PagedResult<UserDto>(items, total, request.Page, request.PageSize));
    }
}

public sealed class GetAllUsersQueryValidator : AbstractValidator<GetAllUsersQuery>
{
    public GetAllUsersQueryValidator()
    {
        RuleFor(request => request.Status)
            .Must(status => string.IsNullOrWhiteSpace(status)
                || status.Equals("active", StringComparison.OrdinalIgnoreCase)
                || status.Equals("inactive", StringComparison.OrdinalIgnoreCase))
            .WithMessage("Status chỉ nhận active hoặc inactive");

        RuleFor(request => request.Page)
            .GreaterThan(0).WithMessage("Page phải lớn hơn 0");

        RuleFor(request => request.PageSize)
            .InclusiveBetween(1, 100).WithMessage("PageSize phải từ 1 đến 100");
    }
}
