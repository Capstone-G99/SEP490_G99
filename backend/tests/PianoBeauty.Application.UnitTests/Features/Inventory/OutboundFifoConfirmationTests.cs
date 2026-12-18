using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

public class OutboundInstrumentSelectionTests
{
    private readonly Mock<IUnitOfWork> uow = new();
    private readonly Mock<IOutboundOrderRepository> orders = new();
    private readonly Mock<IInstrumentRepository> instruments = new();
    private readonly Mock<ICurrentUserService> actor = new();
    private readonly Mock<IUserRepository> users = new();
    private readonly Instrument oldest = Stock(1, "SERIAL-OLDEST", new DateTime(2026, 10, 1));
    private readonly Instrument newest = Stock(2, "SERIAL-NEWEST", new DateTime(2026, 10, 10));

    public OutboundInstrumentSelectionTests()
    {
        uow.Setup(x => x.OutboundOrders).Returns(orders.Object);
        uow.Setup(x => x.Instruments).Returns(instruments.Object);
        actor.Setup(x => x.IsAuthenticated).Returns(true);
        actor.Setup(x => x.UserId).Returns(5);
        users.Setup(x => x.GetByIdAsync(10, It.IsAny<CancellationToken>())).ReturnsAsync(new User
        {
            UserId = 10,
            IsActive = true,
            Role = new Role { RoleCode = "WAREHOUSE_STAFF" }
        });
        var stock = new[] { oldest, newest };
        instruments.Setup(repository => repository.GetByIdAsync(It.IsAny<long>()))
            .ReturnsAsync((long id) => stock.SingleOrDefault(instrument => instrument.InstrumentId == id));
        uow.Setup(x => x.ExecuteInTransactionAsync(It.IsAny<Func<CancellationToken, Task>>(), It.IsAny<CancellationToken>()))
            .Returns((Func<CancellationToken, Task> operation, CancellationToken ct) => operation(ct));
    }

    private static Instrument Stock(long id, string serial, DateTime receivedAt) => new()
    {
        InstrumentId = id,
        InventoryNumber = $"INS-{id}",
        SerialNumber = serial,
        ModelId = 1,
        Condition = "New",
        Status = "Available",
        LocationId = 1,
        ReceivedAt = receivedAt
    };

    private Task<PianoBeauty.Application.Common.Models.Result<OutboundOrderSummaryDto>> Create(long instrumentId = 2) =>
        new CreateOutboundOrderCommandHandler(uow.Object, actor.Object, users.Object).Handle(new(new CreateOutboundOrderDto
        {
            AssignedTo = 10,
            ReferenceDocument = "OUT-NO-FIFO",
            InstrumentIds = [instrumentId]
        }), default);

    [Fact]
    public async Task NewerInstrumentCanBeSelectedWithoutFifoValidation()
    {
        var result = await Create();

        result.StatusCode.Should().Be(201);
        newest.Status.Should().Be("Reserved");
        oldest.Status.Should().Be("Available");
        orders.Verify(x => x.AddAsync(It.Is<OutboundOrder>(o => o.Items.Single().InstrumentId == newest.InstrumentId), It.IsAny<CancellationToken>()), Times.Once);
        instruments.Verify(x => x.GetAllAsync(), Times.Never);
    }

    [Fact]
    public async Task OldestSelectionDoesNotRequireConfirmation()
    {
        var result = await Create(1);

        result.StatusCode.Should().Be(201);
        oldest.Status.Should().Be("Reserved");
        users.Verify(x => x.GetByIdAsync(5, It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task OutboundOrderCapturesTheConfiguredGroupSellingPrice()
    {
        oldest.SellingPrice = 12300000;
        var result = await Create(1);
        result.IsSuccess.Should().BeTrue();
        orders.Verify(x => x.AddAsync(It.Is<OutboundOrder>(o => o.Items.Single().SalePrice == 12300000), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task StockAvailabilityIsStillRequired()
    {
        newest.Status = "Sold";

        var result = await Create();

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

        var result = await Create(oldest.InstrumentId);

        result.StatusCode.Should().Be(201);
        oldest.Status.Should().Be("Reserved");
        oldest.Condition.Should().Be(condition);
        instruments.Verify(x => x.UpdateAsync(It.Is<Instrument>(i => i.InstrumentId == oldest.InstrumentId && i.Status == "Reserved"), It.IsAny<CancellationToken>()), Times.Once);

        var duplicate = await Create(oldest.InstrumentId);

        duplicate.StatusCode.Should().Be(409);
        orders.Verify(x => x.AddAsync(It.IsAny<OutboundOrder>(), It.IsAny<CancellationToken>()), Times.Once);
    }
}
