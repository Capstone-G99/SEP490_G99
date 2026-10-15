using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

public class OutboundFifoConfirmationTests
{
    private readonly Mock<IUnitOfWork> uow = new();
    private readonly Mock<IOutboundOrderRepository> orders = new();
    private readonly Mock<IInstrumentRepository> instruments = new();
    private readonly Mock<ICurrentUserService> actor = new();
    private readonly Mock<IUserRepository> users = new();
    private readonly Instrument oldest = Stock(1, "SERIAL-OLDEST", new DateTime(2026, 10, 1));
    private readonly Instrument newest = Stock(2, "SERIAL-NEWEST", new DateTime(2026, 10, 10));

    public OutboundFifoConfirmationTests()
    {
        uow.Setup(x => x.OutboundOrders).Returns(orders.Object);
        uow.Setup(x => x.Instruments).Returns(instruments.Object);
        actor.Setup(x => x.IsAuthenticated).Returns(true);
        actor.Setup(x => x.UserId).Returns(5);
        users.Setup(x => x.GetByIdAsync(10, It.IsAny<CancellationToken>())).ReturnsAsync(new User
        {
            UserId = 10, IsActive = true, Role = new Role { RoleCode = "WAREHOUSE_STAFF" }
        });
        instruments.Setup(x => x.GetByIdAsync(1)).ReturnsAsync(oldest);
        instruments.Setup(x => x.GetByIdAsync(2)).ReturnsAsync(newest);
        instruments.Setup(x => x.GetAllAsync()).ReturnsAsync([newest, oldest]);
        uow.Setup(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()))
            .Returns((Func<CancellationToken, Task> operation, CancellationToken ct) => operation(ct));
    }

    private static Instrument Stock(long id, string serial, DateTime receivedAt) => new()
    {
        InstrumentId = id, InventoryNumber = $"INS-{id}", SerialNumber = serial, ModelId = 1,
        Condition = "New", Status = "Available", LocationId = 1, ReceivedAt = receivedAt
    };

    private Task<PianoBeauty.Application.Common.Models.Result<OutboundOrderSummaryDto>> Create(bool confirmed = false, long instrumentId = 2) =>
        new CreateOutboundOrderCommandHandler(uow.Object, actor.Object, users.Object).Handle(new(new CreateOutboundOrderDto
        {
            AssignedTo = 10, ReferenceDocument = "OUT-FIFO", InstrumentIds = [instrumentId], ConfirmFifoOverride = confirmed
        }), default);

    [Fact]
    public async Task FifoWarningUsesSerialAndDoesNotReserveStockBeforeConfirmation()
    {
        var result = await Create();

        result.StatusCode.Should().Be(409);
        result.Error.Should().Contain(oldest.SerialNumber!).And.NotContain(oldest.InventoryNumber);
        newest.Status.Should().Be("Available");
        orders.Verify(x => x.AddAsync(It.IsAny<OutboundOrder>(), It.IsAny<CancellationToken>()), Times.Never);
        uow.Verify(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Theory]
    [InlineData("BUSINESS_OWNER")]
    [InlineData("ADMIN")]
    public async Task OwnerCanConfirmAndReserveTheSelectedInstrument(string role)
    {
        users.Setup(x => x.GetByIdAsync(5, It.IsAny<CancellationToken>())).ReturnsAsync(new User
        {
            UserId = 5, IsActive = true, Role = new Role { RoleCode = role }
        });

        var result = await Create(confirmed: true);

        result.StatusCode.Should().Be(201);
        newest.Status.Should().Be("Reserved");
        oldest.Status.Should().Be("Available");
        orders.Verify(x => x.AddAsync(It.Is<OutboundOrder>(o => o.Items.Single().InstrumentId == newest.InstrumentId), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Theory]
    [InlineData("WAREHOUSE_STAFF", true)]
    [InlineData("MANAGER", true)]
    [InlineData("BUSINESS_OWNER", false)]
    public async Task ConfirmationCannotBypassOwnerAuthorization(string role, bool active)
    {
        users.Setup(x => x.GetByIdAsync(5, It.IsAny<CancellationToken>())).ReturnsAsync(new User
        {
            UserId = 5, IsActive = active, Role = new Role { RoleCode = role }
        });

        var result = await Create(confirmed: true);

        result.StatusCode.Should().Be(403);
        newest.Status.Should().Be("Available");
        uow.Verify(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task OldestSelectionDoesNotRequireConfirmation()
    {
        var result = await Create(instrumentId: 1);

        result.StatusCode.Should().Be(201);
        oldest.Status.Should().Be("Reserved");
        users.Verify(x => x.GetByIdAsync(5, It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task OutboundOrderCapturesTheConfiguredGroupSellingPrice()
    {
        oldest.SellingPrice = 12300000;
        var result = await Create(instrumentId: 1);
        result.IsSuccess.Should().BeTrue();
        orders.Verify(x => x.AddAsync(It.Is<OutboundOrder>(o => o.Items.Single().SalePrice == 12300000), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task ConfirmationDoesNotBypassStockAvailability()
    {
        newest.Status = "Sold";

        var result = await Create(confirmed: true);

        result.StatusCode.Should().Be(409);
        newest.Status.Should().Be("Sold");
        orders.Verify(x => x.AddAsync(It.IsAny<OutboundOrder>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Theory]
    [InlineData("Repaired", "Available")]
    [InlineData("Repaired", "Repaired")]
    [InlineData("Đã sửa chữa", "Đã sửa chữa")]
    [InlineData("Used", "Repaired")]
    public async Task RepairedInstrumentIsReservedAndCannotBeAssignedToAnotherOrder(string condition, string status)
    {
        oldest.Condition = condition;
        oldest.Status = status;

        var result = await Create(instrumentId: oldest.InstrumentId);

        result.StatusCode.Should().Be(201);
        oldest.Status.Should().Be("Reserved");
        oldest.Condition.Should().Be(condition);
        instruments.Verify(x => x.UpdateAsync(It.Is<Instrument>(i => i.InstrumentId == oldest.InstrumentId && i.Status == "Reserved"), It.IsAny<CancellationToken>()), Times.Once);

        var duplicate = await Create(instrumentId: oldest.InstrumentId);

        duplicate.StatusCode.Should().Be(409);
        orders.Verify(x => x.AddAsync(It.IsAny<OutboundOrder>(), It.IsAny<CancellationToken>()), Times.Once);
    }
}
