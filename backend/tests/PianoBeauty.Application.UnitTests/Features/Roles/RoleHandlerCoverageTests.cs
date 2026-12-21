using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Roles.Commands;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Roles;

public sealed class RoleHandlerCoverageTests
{
    [Theory]
    [InlineData(true, false, 409)] // UT-ROL-003
    [InlineData(false, true, 409)] // UT-ROL-002
    [InlineData(false, false, 201)] // UT-ROL-001
    public async Task Create_NormalizesRoleAndRejectsDuplicates(bool codeExists, bool nameExists, int expected)
    {
        var repository = new Mock<IRoleRepository>();
        repository.Setup(x => x.ExistsByCodeAsync("STAFF", null, default)).ReturnsAsync(codeExists);
        repository.Setup(x => x.ExistsByNameAsync("Staff", null, default)).ReturnsAsync(nameExists);
        repository.Setup(x => x.AddAsync(It.IsAny<Role>(), default)).ReturnsAsync((Role r, CancellationToken _) => r);
        var command = new CreateRoleCommand(new()
        {
            RoleCode = " staff ",
            RoleName = " Staff ",
            Description = " Team "
        });
        new CreateRoleCommandValidator().Validate(command).IsValid.Should().BeTrue();

        var result = await new CreateRoleCommandHandler(repository.Object).Handle(command, default);
        result.StatusCode.Should().Be(expected);
        repository.Verify(x => x.AddAsync(It.Is<Role>(r => r.RoleCode == "STAFF" && r.RoleName == "Staff" && r.Description == "Team"), default),
            Times.Exactly(expected == 201 ? 1 : 0));
    }

    [Theory]
    [InlineData(false, false, false, 404)]
    [InlineData(true, true, false, 409)]
    [InlineData(true, false, true, 409)]
    [InlineData(true, false, false, 200)]
    public async Task Update_PreservesOriginalOnRejection(bool exists, bool codeExists, bool nameExists, int expected)
    {
        var repository = new Mock<IRoleRepository>();
        var role = new Role { RoleId = 2, RoleCode = "OLD", RoleName = "Old" };
        repository.Setup(x => x.GetByIdAsync(2, default)).ReturnsAsync(exists ? role : null);
        repository.Setup(x => x.ExistsByCodeAsync("STAFF", 2, default)).ReturnsAsync(codeExists);
        repository.Setup(x => x.ExistsByNameAsync("Staff", 2, default)).ReturnsAsync(nameExists);
        var result = await new UpdateRoleCommandHandler(repository.Object)
            .Handle(new(2, new() { RoleCode = " staff ", RoleName = " Staff " }), default);
        result.StatusCode.Should().Be(expected);
        role.RoleCode.Should().Be(expected == 200 ? "STAFF" : "OLD");
        repository.Verify(x => x.UpdateAsync(role, default), Times.Exactly(expected == 200 ? 1 : 0));
    }

    [Theory]
    [InlineData(null, 0, 404)]
    [InlineData("ADMIN", 0, 409)]
    [InlineData("admin", 0, 409)]
    [InlineData("STAFF", 1, 409)]
    [InlineData("STAFF", 0, 204)]
    public async Task Delete_ProtectsAdminAndAssignedRole(string? code, int users, int expected)
    {
        var repository = new Mock<IRoleRepository>();
        var role = new Role { RoleId = 2, RoleCode = code ?? "" };
        repository.Setup(x => x.GetByIdAsync(2, default)).ReturnsAsync(code == null ? null : role);
        repository.Setup(x => x.CountUsersAsync(2, default)).ReturnsAsync(users);
        var result = await new DeleteRoleCommandHandler(repository.Object).Handle(new(2), default);
        result.StatusCode.Should().Be(expected);
        repository.Verify(x => x.DeleteAsync(role, default), Times.Exactly(expected == 204 ? 1 : 0));
    }

    [Theory]
    [InlineData(false, false, 404)]
    [InlineData(true, false, 404)]
    [InlineData(true, true, 200)]
    public async Task ReplacePermissions_RequiresExistingRoleAndPermissions(bool roleExists, bool permissionsExist, int expected)
    {
        var roles = new Mock<IRoleRepository>();
        var permissions = new Mock<IPermissionRepository>();
        roles.Setup(x => x.GetByIdAsync(2, default)).ReturnsAsync(roleExists ? new Role { RoleId = 2, RoleCode = "STAFF" } : null);
        permissions.Setup(x => x.AllExistAsync(It.IsAny<IReadOnlyCollection<long>>(), default)).ReturnsAsync(permissionsExist);
        var result = await new UpdateRolePermissionsCommandHandler(roles.Object, permissions.Object)
            .Handle(new(2, new() { PermissionIds = [1, 3] }), default);
        result.StatusCode.Should().Be(expected);
        roles.Verify(x => x.ReplacePermissionsAsync(2, It.Is<IReadOnlyCollection<long>>(ids => ids.SequenceEqual(new long[] { 1, 3 })), default),
            Times.Exactly(expected == 200 ? 1 : 0));
    }
}
