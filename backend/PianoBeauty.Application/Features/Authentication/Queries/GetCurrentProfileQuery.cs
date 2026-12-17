using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Users.DTOs;

namespace PianoBeauty.Application.Features.Authentication.Queries;

public sealed record GetCurrentProfileQuery(long UserId) : IRequest<UserDto?>;

public sealed class GetCurrentProfileQueryHandler(IUserRepository users)
    : IRequestHandler<GetCurrentProfileQuery, UserDto?>
{
    public async Task<UserDto?> Handle(GetCurrentProfileQuery request, CancellationToken cancellationToken)
    {
        var user = await users.GetByIdAsync(request.UserId, cancellationToken);
        return user is null ? null : UserMappings.ToDto(user);
    }
}
