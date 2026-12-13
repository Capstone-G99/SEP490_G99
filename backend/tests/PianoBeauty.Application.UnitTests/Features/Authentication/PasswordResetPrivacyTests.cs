using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Authentication.Commands;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Authentication;

public sealed class PasswordResetPrivacyTests
{
    [Fact]
    public async Task ExistingAndUnknownEmail_ReturnIdenticalPublicResponses_OnlyExistingCreatesRequest()
    {
        var users = new Mock<IUserRepository>();
        var requests = new Mock<IPasswordResetRequestRepository>();
        var mail = new Mock<IEmailService>(MockBehavior.Strict);
        var user = new User { UserId = 42, Email = "known@local.test", IsActive = true, Role = new Role { RoleCode = "WAREHOUSE_STAFF" } };
        users.Setup(x => x.GetByEmailAsync(user.Email, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        requests.Setup(x => x.GetPendingByUserIdAsync(user.UserId, It.IsAny<CancellationToken>())).ReturnsAsync((PasswordResetRequest?)null);
        var sut = new RequestPasswordResetCommandHandler(users.Object, requests.Object, mail.Object);

        var known = await sut.Handle(new RequestPasswordResetCommand(user.Email), default);
        var unknown = await sut.Handle(new RequestPasswordResetCommand("unknown@local.test"), default);

        known.IsSuccess.Should().BeTrue();
        unknown.IsSuccess.Should().BeTrue();
        known.Data.Should().Be(unknown.Data);
        known.Data!.RequiresAdminApproval.Should().BeFalse();
        requests.Verify(x => x.AddAsync(It.Is<PasswordResetRequest>(r => r.UserId == 42 && r.Status == PasswordResetRequestStatuses.Pending), It.IsAny<CancellationToken>()), Times.Once);
        requests.Verify(x => x.AddAsync(It.IsAny<PasswordResetRequest>(), It.IsAny<CancellationToken>()), Times.Once);
        mail.VerifyNoOtherCalls();
    }

    [Fact]
    public async Task InactiveEmail_DoesNotCreateResetRequest()
    {
        var users = new Mock<IUserRepository>();
        var requests = new Mock<IPasswordResetRequestRepository>(MockBehavior.Strict);
        users.Setup(x => x.GetByEmailAsync("inactive@local.test", It.IsAny<CancellationToken>()))
            .ReturnsAsync(new User { UserId = 7, IsActive = false });
        var sut = new RequestPasswordResetCommandHandler(users.Object, requests.Object, Mock.Of<IEmailService>());

        var result = await sut.Handle(new RequestPasswordResetCommand("inactive@local.test"), default);

        result.IsSuccess.Should().BeTrue();
        result.Data!.RequiresAdminApproval.Should().BeFalse();
        requests.VerifyNoOtherCalls();
    }
}
