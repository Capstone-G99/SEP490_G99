using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence;

/// <summary>
/// Creates the minimum local data required to test authentication.
/// This seeder is called only when the API runs in Development.
/// </summary>
public static class DevelopmentDataSeeder
{
    public const string AdminEmail = "admin@pianobeauty.local";
    public const string AdminPassword = "PianoDev123!";
    public const string StaffEmail = "staff@pianobeauty.local";
    public const string StaffPassword = "PianoStaff123!";

    public static async Task SeedAsync(IServiceProvider services, CancellationToken cancellationToken = default)
    {
        using var scope = services.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
        var passwordHasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher>();

        var adminRole = await GetOrCreateRoleAsync(
            dbContext,
            roleCode: "ADMIN",
            roleName: "Administrator",
            description: "Development administrator role",
            cancellationToken);

        var staffRole = await GetOrCreateRoleAsync(
            dbContext,
            roleCode: "STAFF",
            roleName: "Staff",
            description: "Development staff role",
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);

        await CreateUserIfMissingAsync(
            dbContext,
            passwordHasher,
            username: "admin",
            email: AdminEmail,
            password: AdminPassword,
            fullName: "Local Administrator",
            roleId: adminRole.RoleId,
            cancellationToken);

        await CreateUserIfMissingAsync(
            dbContext,
            passwordHasher,
            username: "staff",
            email: StaffEmail,
            password: StaffPassword,
            fullName: "Local Staff",
            roleId: staffRole.RoleId,
            cancellationToken);

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    private static async Task<Role> GetOrCreateRoleAsync(
        PianoBeautyDbContext dbContext,
        string roleCode,
        string roleName,
        string description,
        CancellationToken cancellationToken)
    {
        var role = await dbContext.Roles
            .SingleOrDefaultAsync(item => item.RoleCode == roleCode, cancellationToken);

        if (role is not null)
        {
            return role;
        }

        role = new Role
        {
            RoleCode = roleCode,
            RoleName = roleName,
            Description = description
        };

        await dbContext.Roles.AddAsync(role, cancellationToken);
        return role;
    }

    private static async Task CreateUserIfMissingAsync(
        PianoBeautyDbContext dbContext,
        IPasswordHasher passwordHasher,
        string username,
        string email,
        string password,
        string fullName,
        long roleId,
        CancellationToken cancellationToken)
    {
        var exists = await dbContext.Users
            .AnyAsync(item => item.Email == email || item.Username == username, cancellationToken);

        if (exists)
        {
            return;
        }

        var now = DateTime.UtcNow;
        await dbContext.Users.AddAsync(new User
        {
            Username = username,
            Email = email,
            PasswordHash = passwordHasher.Hash(password),
            FullName = fullName,
            RoleId = roleId,
            IsActive = true,
            FailedLoginAttempts = 0,
            LockedUntil = null,
            CreatedAt = now,
            UpdatedAt = now
        }, cancellationToken);
    }
}
