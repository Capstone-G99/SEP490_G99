using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

public sealed class GetOrderHandoverByIdQueryHandlerTests
{
    private readonly Mock<IOrderHandoverRepository> _repository = new();

    [Fact]
    public async Task Handle_WhenHandoverDoesNotExist_ReturnsNotFound()
    {
        _repository.Setup(x => x.GetByIdAsync(999, It.IsAny<CancellationToken>())).ReturnsAsync((OrderHandover?)null);

        var result = await new GetOrderHandoverByIdQueryHandler(_repository.Object).Handle(new(999), default);

        result.StatusCode.Should().Be(404);
        result.Error.Should().Be("Không tìm thấy đơn bàn giao");
    }

    [Fact]
    public async Task Handle_WhenHandoverExists_ReturnsInstrumentAndAccessoryDetails()
    {
        var handover = new OrderHandover
        {
            OrderHandoverId = 1,
            HandoverCode = "BG-001",
            CustomerName = "Customer",
            SaleStaffId = 2,
            Status = "WAITING_PICKING",
            Items =
            [
                new OrderHandoverItem
                {
                    OrderHandoverItemId = 10, InstrumentId = 100, Quantity = 1, SalePrice = 1000,
                    Instrument = new Instrument { InstrumentId = 100, InventoryNumber = "INV-100", Condition = "New" }
                },
                new OrderHandoverItem
                {
                    OrderHandoverItemId = 11, AccessoryId = 200, Quantity = 2, SalePrice = 25,
                    Accessory = new Accessory { AccessoryId = 200, AccessoryCode = "ACC", AccessoryName = "Bench", Unit = "pcs" }
                }
            ]
        };
        _repository.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(handover);

        var result = await new GetOrderHandoverByIdQueryHandler(_repository.Object).Handle(new(1), default);

        result.IsSuccess.Should().BeTrue();
        result.Data!.InstrumentCount.Should().Be(1);
        result.Data.AccessoryCount.Should().Be(2);
        result.Data.TotalAmount.Should().Be(1050);
        result.Data.Items.Should().Contain(x => x.ItemType == "INSTRUMENT" && x.InventoryNumber == "INV-100");
        result.Data.Items.Should().Contain(x => x.ItemType == "ACCESSORY" && x.AccessoryCode == "ACC");
    }

    [Fact]
    public async Task Handle_WhenItemWasRemoved_KeepsHistoryButExcludesItFromTotals()
    {
        var handover = new OrderHandover
        {
            OrderHandoverId = 1,
            HandoverCode = "BG-001",
            CustomerName = "Customer",
            Status = "WAITING_PICKING",
            Items = [new OrderHandoverItem
            {
                OrderHandoverItemId = 10, InstrumentId = 100, Quantity = 1, SalePrice = 1000,
                Notes = "[REMOVED_FROM_HANDOVER]"
            }]
        };
        _repository.Setup(x => x.GetByIdAsync(1, It.IsAny<CancellationToken>())).ReturnsAsync(handover);

        var result = await new GetOrderHandoverByIdQueryHandler(_repository.Object).Handle(new(1), default);

        result.Data!.ItemCount.Should().Be(0);
        result.Data.TotalAmount.Should().Be(0);
        result.Data.Items.Should().ContainSingle(x => x.RemovedFromHandover);
    }
}
