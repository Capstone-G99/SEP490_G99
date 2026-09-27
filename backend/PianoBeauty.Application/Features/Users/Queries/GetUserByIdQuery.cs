using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Users.DTOs;

namespace PianoBeauty.Application.Features.Users.Queries;

public sealed record GetUserByIdQuery(long Id) : IRequest<Result<UserDto>>;

public sealed class GetUserByIdQueryHandler : IRequestHandler<GetUserByIdQuery, Result<UserDto>>
{
    private readonly IUserRepository _userRepository;

    public GetUserByIdQueryHandler(IUserRepository userRepository)
    {
        _userRepository = userRepository;
    }

    public async Task<Result<UserDto>> Handle(
        GetUserByIdQuery request,
        CancellationToken cancellationToken)
    {
        var user = await _userRepository.GetByIdAsync(request.Id, cancellationToken);
        return user is null
            ? Result<UserDto>.Failure("Không tìm thấy user", 404)
            : Result<UserDto>.Success(UserMappings.ToDto(user));
    }
}
