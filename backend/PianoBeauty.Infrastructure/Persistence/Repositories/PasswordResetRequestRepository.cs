using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class PasswordResetRequestRepository : IPasswordResetRequestRepository
{
    private readonly PianoBeautyDbContext _context;
    public PasswordResetRequestRepository(PianoBeautyDbContext context) => _context = context;

    private IQueryable<PasswordResetRequest> Detailed => _context.PasswordResetRequests
        .Include(x => x.User)
            .ThenInclude(x => x.Role)
        .Include(x => x.ProcessedByUser);

    public Task<PasswordResetRequest?> GetByIdAsync(long id, CancellationToken cancellationToken = default)
    {
        return Detailed.SingleOrDefaultAsync(x => x.PasswordResetRequestId == id, cancellationToken);
    }

    public Task<PasswordResetRequest?> GetByTokenHashAsync(string tokenHash, CancellationToken cancellationToken = default)
    {
        return Detailed.SingleOrDefaultAsync(x => x.TokenHash == tokenHash, cancellationToken);
    }

    public Task<PasswordResetRequest?> GetPendingByUserIdAsync(long userId, CancellationToken cancellationToken = default)
    {
        return Detailed
            .OrderByDescending(x => x.RequestedAt)
            .FirstOrDefaultAsync(x => x.UserId == userId && x.Status == PasswordResetRequestStatuses.Pending, cancellationToken);
    }

    public async Task<IReadOnlyList<PasswordResetRequest>> GetAllAsync(CancellationToken cancellationToken = default)
    {
        return await Detailed
            .OrderByDescending(x => x.RequestedAt)
            .ToListAsync(cancellationToken);
    }

    public async Task AddAsync(
        PasswordResetRequest request,
        CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;
        request.CreatedAt = now;
        request.UpdatedAt = now;
        _context.PasswordResetRequests.Add(request);
        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task UpdateAsync(
        PasswordResetRequest request,
        CancellationToken cancellationToken = default)
    {
        request.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(cancellationToken);
    }
}
