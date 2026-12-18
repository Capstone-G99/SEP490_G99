using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Roles.Commands;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Roles;

public class RoleCodeTests
{
    [Fact]
    public void SupportedRolesMatchTheFiveSystemRoles()
    {
        RoleCodes.All.Should().BeEquivalentTo(new[]
        {
            "BUSINESS_OWNER", "ADMIN", "SALE_STAFF", "WAREHOUSE_STAFF", "REPAIR_TECHNICIAN"
        });
    }

    [Fact]
    public async Task UnsupportedCodeCannotBeCreatedOrAssignedToAnExistingRole()
    {
        var repository = new Mock<IRoleRepository>(MockBehavior.Strict);
        var role = new Role { RoleId = 1, RoleCode = RoleCodes.SaleStaff };
        repository.Setup(store => store.GetByIdAsync(1, default)).ReturnsAsync(role);
        var code = Guid.NewGuid().ToString("N");

        var create = new CreateRoleCommandHandler(repository.Object);
        var created = await create.Handle(new CreateRoleCommand(new() { RoleCode = code }), default);
        var update = new UpdateRoleCommandHandler(repository.Object);
        var updated = await update.Handle(new UpdateRoleCommand(1, new() { RoleCode = code }), default);

        created.StatusCode.Should().Be(400);
        updated.StatusCode.Should().Be(400);
        role.RoleCode.Should().Be(RoleCodes.SaleStaff);
    }
}
