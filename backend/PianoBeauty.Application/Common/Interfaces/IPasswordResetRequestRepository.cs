using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IPasswordResetRequestRepository
{
    Task<PasswordResetRequest?> GetByIdAsync(long id, CancellationToken cancellationToken = default);
    Task<PasswordResetRequest?> GetByTokenHashAsync(string tokenHash, CancellationToken cancellationToken = default);
    Task<PasswordResetRequest?> GetPendingByUserIdAsync(long userId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<PasswordResetRequest>> GetAllAsync(CancellationToken cancellationToken = default);
    Task AddAsync(
        PasswordResetRequest request,
        CancellationToken cancellationToken = default);
    Task UpdateAsync(
        PasswordResetRequest request,
        CancellationToken cancellationToken = default);
}
