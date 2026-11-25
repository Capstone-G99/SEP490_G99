using FluentAssertions;
using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Users.Commands;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Users;

public sealed class UnlockUserCommandHandlerTests
{
    [Fact]
    public async Task Handle_ClearsLockoutAndFailedAttempts()
    {
        var user = new User
        {
            UserId = 42,
            Username = "locked.user",
            FullName = "Locked User",
            Email = "locked@example.com",
            FailedLoginAttempts = 5,
            LockedUntil = DateTime.UtcNow.AddMinutes(20),
            IsActive = true
        };
        var repository = new Mock<IUserRepository>(MockBehavior.Strict);
        repository.Setup(item => item.GetByIdAsync(42, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        repository.Setup(item => item.UpdateAsync(user, It.IsAny<CancellationToken>()))
            .Returns(Task.CompletedTask);

        var handler = new UnlockUserCommandHandler(repository.Object);
        var result = await handler.Handle(new UnlockUserCommand(42), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        user.FailedLoginAttempts.Should().Be(0);
        user.LockedUntil.Should().BeNull();
        result.Data!.FailedLoginAttempts.Should().Be(0);
        result.Data.LockedUntil.Should().BeNull();
    }

    [Fact]
    public async Task Handle_Returns404_WhenUserDoesNotExist()
    {
        var repository = new Mock<IUserRepository>(MockBehavior.Strict);
        repository.Setup(item => item.GetByIdAsync(404, It.IsAny<CancellationToken>()))
            .ReturnsAsync((User?)null);

        var handler = new UnlockUserCommandHandler(repository.Object);
        var result = await handler.Handle(new UnlockUserCommand(404), CancellationToken.None);

        result.StatusCode.Should().Be(404);
    }
}
