using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class UserRepository : IUserRepository
{
    private readonly PianoBeautyDbContext _context;

    public UserRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<User?> GetByEmailAsync(
        string email,
        CancellationToken cancellationToken = default)
    {
        return await _context.Users
            .Include(user => user.Role)
                .ThenInclude(role => role.RolePermissions)
                .ThenInclude(rolePermission => rolePermission.Permission)
            .SingleOrDefaultAsync(user => user.Email == email, cancellationToken);
    }

    public async Task<User?> GetByIdAsync(
        long userId,
        CancellationToken cancellationToken = default)
    {
        return await _context.Users
            .Include(user => user.Role)
                .ThenInclude(role => role.RolePermissions)
                .ThenInclude(rolePermission => rolePermission.Permission)
            .SingleOrDefaultAsync(user => user.UserId == userId, cancellationToken);
    }

    public async Task<IReadOnlyList<User>> GetAllAsync(
        CancellationToken cancellationToken = default)
    {
        return await _context.Users
            .Include(user => user.Role)
            .OrderBy(user => user.Username)
            .ToListAsync(cancellationToken);
    }

    public async Task<User> AddAsync(
        User user,
        CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;
        user.CreatedAt = now;
        user.UpdatedAt = now;
        _context.Users.Add(user);
        await _context.SaveChangesAsync(cancellationToken);
        await _context.Entry(user).Reference(item => item.Role).LoadAsync(cancellationToken);
        return user;
    }

    public async Task UpdateAsync(
        User user,
        CancellationToken cancellationToken = default)
    {
        user.UpdatedAt = DateTime.UtcNow;
        _context.Users.Update(user);
        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task<bool> ExistsByUsernameAsync(
        string username,
        long? excludeUserId = null,
        CancellationToken cancellationToken = default)
    {
        var query = _context.Users.Where(user => user.Username == username);
        if (excludeUserId.HasValue)
        {
            query = query.Where(user => user.UserId != excludeUserId.Value);
        }

        return await query.AnyAsync(cancellationToken);
    }

    public async Task<bool> ExistsByEmailAsync(
        string email,
        long? excludeUserId = null,
        CancellationToken cancellationToken = default)
    {
        var query = _context.Users.Where(user => user.Email == email);
        if (excludeUserId.HasValue)
        {
            query = query.Where(user => user.UserId != excludeUserId.Value);
        }

        return await query.AnyAsync(cancellationToken);
    }
}
