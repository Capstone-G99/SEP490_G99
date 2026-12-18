using FluentAssertions;
using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Authentication.Commands;
using PianoBeauty.Application.Features.Authentication.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Authentication;

/// <summary>
/// Unit tests for <see cref="LoginCommandHandler"/> — covers the lockout
/// rule from specs/user-roles.md §6:
///   - 5 failed attempts within the lockout window -> 429 with LockedUntil
///   - LockedUntil in the past -> reset counter and allow login
///   - Inactive account rejected with 403 even when password matches
///   - Wrong email/password -> 401
/// </summary>
public sealed class LoginCommandHandlerTests
{
    private readonly Mock<IUserRepository> _userRepository = new(MockBehavior.Strict);
    private readonly Mock<IPasswordHasher> _passwordHasher = new(MockBehavior.Strict);
    private readonly Mock<IJwtTokenService> _jwtTokenService = new(MockBehavior.Strict);
    private readonly LoginCommandHandler _sut;

    public LoginCommandHandlerTests()
    {
        _sut = new LoginCommandHandler(
            _userRepository.Object,
            _passwordHasher.Object,
            _jwtTokenService.Object);
    }

    private static LoginCommand ValidCommand() =>
        new(new LoginRequestDto { Email = "admin@pianobeauty.local", Password = "P@ssw0rd!" });

    private User BuildActiveUser(int failedAttempts = 0, DateTime? lockedUntil = null) =>
        new()
        {
            UserId = 1,
            Username = "admin",
            Email = "admin@pianobeauty.local",
            PasswordHash = "hashed",
            FullName = "Admin User",
            IsActive = true,
            FailedLoginAttempts = failedAttempts,
            LockedUntil = lockedUntil,
            Role = new Role { RoleCode = "ADMIN" }
        };

    [Fact]
    public async Task UnsupportedRoleCannotReceiveAccessToken()
    {
        var user = BuildActiveUser();
        user.Role.RoleCode = Guid.NewGuid().ToString("N");
        _userRepository.Setup(repository => repository.GetByEmailAsync(user.Email, default))
            .ReturnsAsync(user);
        _passwordHasher.Setup(hasher => hasher.Verify("P@ssw0rd!", user.PasswordHash))
            .Returns(true);

        var result = await _sut.Handle(ValidCommand(), default);

        result.StatusCode.Should().Be(403);
        _jwtTokenService.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task Handle_Returns401_WhenUserDoesNotExist()
    {
        _userRepository
            .Setup(r => r.GetByEmailAsync("admin@pianobeauty.local", It.IsAny<CancellationToken>()))
            .ReturnsAsync((User?)null);

        var result = await _sut.Handle(ValidCommand(), CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(401);
        result.Error.Should().Contain("không chính xác");
    }

    [Fact]
    public async Task Handle_Returns403_WhenUserIsInactive()
    {
        var user = BuildActiveUser();
        user.IsActive = false;
        _userRepository
            .Setup(r => r.GetByEmailAsync("admin@pianobeauty.local", It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);

        var result = await _sut.Handle(ValidCommand(), CancellationToken.None);

        result.StatusCode.Should().Be(403);
        _passwordHasher.VerifyNoOtherCalls(); // never even reaches password check
    }

    [Fact]
    public async Task Handle_Returns429_WhenAccountIsCurrentlyLocked()
    {
        var lockedUntil = DateTime.UtcNow.AddMinutes(15);
        var user = BuildActiveUser(failedAttempts: 5, lockedUntil: lockedUntil);
        _userRepository
            .Setup(r => r.GetByEmailAsync("admin@pianobeauty.local", It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);

        var result = await _sut.Handle(ValidCommand(), CancellationToken.None);

        result.StatusCode.Should().Be(429);
        result.Error.Should().Contain("khóa");
    }

    [Fact]
    public async Task Handle_ResetsLockoutAndReturns200_WhenPreviousLockoutHasExpired()
    {
        var user = BuildActiveUser(failedAttempts: 5, lockedUntil: DateTime.UtcNow.AddMinutes(-1));
        _userRepository
            .Setup(r => r.GetByEmailAsync("admin@pianobeauty.local", It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _passwordHasher
            .Setup(h => h.Verify("P@ssw0rd!", "hashed"))
            .Returns(true);
        _userRepository
            .Setup(r => r.UpdateAsync(user, It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);
        _jwtTokenService
            .Setup(j => j.GenerateToken(user))
            .Returns(new JwtTokenResult("token-abc", 900, "Bearer"));

        var result = await _sut.Handle(ValidCommand(), CancellationToken.None);

        result.StatusCode.Should().Be(200);
        user.FailedLoginAttempts.Should().Be(0);
        user.LockedUntil.Should().BeNull();
        result.Data!.AccessToken.Should().Be("token-abc");
    }

    [Fact]
    public async Task Handle_Returns200_WithRoleAndUserMetadata_OnHappyPath()
    {
        var user = BuildActiveUser();
        _userRepository
            .Setup(r => r.GetByEmailAsync("admin@pianobeauty.local", It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _passwordHasher
            .Setup(h => h.Verify("P@ssw0rd!", "hashed"))
            .Returns(true);
        _userRepository
            .Setup(r => r.UpdateAsync(user, It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);
        _jwtTokenService
            .Setup(j => j.GenerateToken(user))
            .Returns(new JwtTokenResult("token-abc", 900, "Bearer"));

        var result = await _sut.Handle(ValidCommand(), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Data!.User.Role.Should().Be("ADMIN");
        result.Data.User.Email.Should().Be("admin@pianobeauty.local");
    }

    [Fact]
    public async Task Handle_LocksAccountAndReturns429_AfterFiveWrongPasswords()
    {
        var user = BuildActiveUser(failedAttempts: 4);
        _userRepository
            .Setup(r => r.GetByEmailAsync("admin@pianobeauty.local", It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _passwordHasher
            .Setup(h => h.Verify("P@ssw0rd!", "hashed"))
            .Returns(false);
        _userRepository
            .Setup(r => r.UpdateAsync(user, It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);

        var result = await _sut.Handle(ValidCommand(), CancellationToken.None);

        result.StatusCode.Should().Be(429);
        user.FailedLoginAttempts.Should().Be(5);
        user.LockedUntil.Should().NotBeNull();
        user.LockedUntil!.Value.Should().BeAfter(DateTime.UtcNow.AddMinutes(29));
        user.LockedUntil.Value.Should().BeBefore(DateTime.UtcNow.AddMinutes(31));
    }

    [Fact]
    public async Task Handle_Returns401_AndIncrementsCounter_OnSingleWrongPassword()
    {
        var user = BuildActiveUser(failedAttempts: 0);
        _userRepository
            .Setup(r => r.GetByEmailAsync("admin@pianobeauty.local", It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _passwordHasher
            .Setup(h => h.Verify("P@ssw0rd!", "hashed"))
            .Returns(false);
        _userRepository
            .Setup(r => r.UpdateAsync(user, It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);

        var result = await _sut.Handle(ValidCommand(), CancellationToken.None);

        result.StatusCode.Should().Be(401);
        user.FailedLoginAttempts.Should().Be(1);
        user.LockedUntil.Should().BeNull();
    }

    [Fact]
    public async Task Handle_NormalisesEmailToLowercaseBeforeLookup()
    {
        var command = new LoginCommand(new LoginRequestDto
        {
            Email = "  Admin@PianoBeauty.LOCAL  ",
            Password = "P@ssw0rd!"
        });

        _userRepository
            .Setup(r => r.GetByEmailAsync("admin@pianobeauty.local", It.IsAny<CancellationToken>()))
            .ReturnsAsync((User?)null);

        var result = await _sut.Handle(command, CancellationToken.None);

        result.StatusCode.Should().Be(401);
        _userRepository.Verify(
            r => r.GetByEmailAsync("admin@pianobeauty.local", It.IsAny<CancellationToken>()),
            Times.Once);
    }
}
