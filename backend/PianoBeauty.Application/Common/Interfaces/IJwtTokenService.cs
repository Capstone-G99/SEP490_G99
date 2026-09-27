using PianoBeauty.Application.Common.Models;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IJwtTokenService
{
    JwtTokenResult GenerateToken(User user);
}
