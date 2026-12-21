using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Permissions.Commands;
using PianoBeauty.Application.Features.Permissions.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Permissions;

public sealed class PermissionHandlerCoverageTests
{
    [Theory]
    [InlineData(true, false, 409)]
    [InlineData(false, true, 409)]
    [InlineData(false, false, 201)]
    public async Task Create_NormalizesCodeAndRejectsDuplicates(bool codeExists, bool nameExists, int expected)
    {
        var repository = new Mock<IPermissionRepository>();
        repository.Setup(x => x.ExistsByCodeAsync("inventory.read", null, default)).ReturnsAsync(codeExists);
        repository.Setup(x => x.ExistsByNameAsync("Read", null, default)).ReturnsAsync(nameExists);
        repository.Setup(x => x.AddAsync(It.IsAny<Permission>(), default)).ReturnsAsync((Permission p, CancellationToken _) => p);
        var result = await new CreatePermissionCommandHandler(repository.Object)
            .Handle(new(new() { PermissionCode = " INVENTORY.READ ", PermissionName = " Read ", Description = " Test " }), default);
        result.StatusCode.Should().Be(expected);
        repository.Verify(x => x.AddAsync(It.Is<Permission>(p =>
            p.PermissionCode == "inventory.read" && p.PermissionName == "Read" && p.Description == "Test"), default),
            Times.Exactly(expected == 201 ? 1 : 0));
        if (expected == 201) result.Data!.PermissionCode.Should().Be("inventory.read");
    }

    [Theory]
    [InlineData(false, false, false, 404)]
    [InlineData(true, true, false, 409)]
    [InlineData(true, false, true, 409)]
    [InlineData(true, false, false, 200)]
    public async Task Update_RejectsMissingOrDuplicateAndPersistsNormalizedValues(bool exists, bool codeExists, bool nameExists, int expected)
    {
        var repository = new Mock<IPermissionRepository>();
        var permission = new Permission { PermissionId = 2, PermissionCode = "old" };
        repository.Setup(x => x.GetByIdAsync(2, default)).ReturnsAsync(exists ? permission : null);
        repository.Setup(x => x.ExistsByCodeAsync("inventory.read", 2, default)).ReturnsAsync(codeExists);
        repository.Setup(x => x.ExistsByNameAsync("Read", 2, default)).ReturnsAsync(nameExists);
        var result = await new UpdatePermissionCommandHandler(repository.Object)
            .Handle(new(2, new() { PermissionCode = " INVENTORY.READ ", PermissionName = " Read " }), default);
        result.StatusCode.Should().Be(expected);
        permission.PermissionCode.Should().Be(expected == 200 ? "inventory.read" : "old");
        repository.Verify(x => x.UpdateAsync(permission, default), Times.Exactly(expected == 200 ? 1 : 0));
    }

    [Theory]
    [InlineData(false, 0, 404)]
    [InlineData(true, 1, 409)]
    [InlineData(true, 0, 204)]
    public async Task Delete_ProtectsAssignedPermission(bool exists, int roles, int expected)
    {
        var repository = new Mock<IPermissionRepository>();
        var permission = new Permission { PermissionId = 2 };
        repository.Setup(x => x.GetByIdAsync(2, default)).ReturnsAsync(exists ? permission : null);
        repository.Setup(x => x.CountRolesAsync(2, default)).ReturnsAsync(roles);
        var result = await new DeletePermissionCommandHandler(repository.Object).Handle(new(2), default);
        result.StatusCode.Should().Be(expected);
        repository.Verify(x => x.DeleteAsync(permission, default), Times.Exactly(expected == 204 ? 1 : 0));
    }

    [Theory]
    [InlineData(false, 404)]
    [InlineData(true, 200)]
    public async Task AssignGroup_DeduplicatesAndNormalizesBeforeWriting(bool exists, int expected)
    {
        var repository = new Mock<IPermissionRepository>();
        repository.Setup(x => x.AllExistAsync(It.Is<IReadOnlyCollection<long>>(ids => ids.Count == 2), default)).ReturnsAsync(exists);
        var result = await new AssignPermissionGroupCommandHandler(repository.Object)
            .Handle(new(" INVENTORY ", new() { PermissionIds = [1, 1, 2] }), default);
        result.StatusCode.Should().Be(expected);
        repository.Verify(x => x.AssignGroupAsync("inventory", It.Is<IReadOnlyCollection<long>>(ids => ids.SequenceEqual(new long[] { 1, 2 })), default),
            Times.Exactly(exists ? 1 : 0));
    }

    [Theory]
    [InlineData(false, 404)]
    [InlineData(true, 200)]
    public async Task Detail_MapsAssignedRoleCount(bool exists, int expected)
    {
        var repository = new Mock<IPermissionRepository>();
        repository.Setup(x => x.GetByIdAsync(2, default)).ReturnsAsync(exists ? new Permission { PermissionId = 2, PermissionCode = "read" } : null);
        repository.Setup(x => x.CountRolesAsync(2, default)).ReturnsAsync(3);
        var result = await new GetPermissionByIdQueryHandler(repository.Object).Handle(new(2), default);
        result.StatusCode.Should().Be(expected);
        if (exists) result.Data!.RoleCount.Should().Be(3);
    }

    [Fact]
    public async Task List_MapsRepositoryPermissions()
    {
        var repository = new Mock<IPermissionRepository>();
        repository.Setup(x => x.GetAllAsync(default)).ReturnsAsync(new List<Permission> { new() { PermissionId = 2, PermissionCode = "read" } });
        var result = await new GetAllPermissionsQueryHandler(repository.Object).Handle(new(), default);
        result.Data.Should().ContainSingle().Which.PermissionCode.Should().Be("read");
    }
}
