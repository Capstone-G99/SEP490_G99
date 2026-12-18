using System.Text.Json;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Inventory.Queries;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence.Repositories;

namespace PianoBeauty.API.IntegrationTests;

public partial class BusinessOperationsTests
{
    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task OutboundDeliverySchedule_CreateReloadSetAndClearWithoutChangingOutboundDate(bool hasSchedule)
    {
        await using var db = Database();
        await Seed(db);
        db.Instruments.Add(new Instrument
        {
            InstrumentId = 1,
            ModelId = 1,
            InstrumentTypeId = 1,
            InventoryNumber = "SCHEDULE-1",
            Condition = "New",
            Status = "Available",
            LocationId = 1
        });
        await Save(db);

        var uow = new UnitOfWork(db);
        var initialDate = hasSchedule ? DateTime.UtcNow.Date.AddDays(2) : (DateTime?)null;
        var create = new CreateOrderHandoverDto
        {
            CustomerName = "Khách",
            DeliveryAddress = "Địa chỉ",
            ExpectedDeliveryDate = initialDate,
            PaymentDetails = PaymentInput(),
            Items = [new() { InstrumentId = 1, SalePrice = 500 }],
        };
        var created = await new CreateOutboundOrderCommandHandler(uow, new Actor(1), new UserRepository(db)).Handle(new(new CreateOutboundOrderDto
        {
            CustomerName = create.CustomerName,
            DeliveryAddress = create.DeliveryAddress,
            PaymentDetails = create.PaymentDetails,
            SalesChannel = create.SalesChannel,
            ExpectedDeliveryDate = create.ExpectedDeliveryDate,
            Items = create.Items
        }), default);
        created.IsSuccess.Should().BeTrue(created.Error);
        var id = created.Data!.OutboundOrderId;
        created.Data.ExpectedDeliveryDate.Should().Be(initialDate);

        var outboundRepository = new OutboundOrderRepository(db);
        var detailQuery = new GetOutboundOrderByIdQueryHandler(outboundRepository, uow.RepairOrders);
        var legacyQuery = new GetOrderHandoverByIdQueryHandler(new OrderHandoverRepository(db));
        db.ChangeTracker.Clear();
        var initialDetail = (await detailQuery.Handle(new(id), default)).Data!;
        initialDetail.ExpectedDeliveryDate.Should().Be(initialDate);
        var originalOutboundDate = initialDetail.OutboundDate;

        var handler = new UpdateOutboundOrderCommandHandler(uow, new Actor(1));
        var jsonOptions = new JsonSerializerOptions(JsonSerializerDefaults.Web);
        var update = JsonSerializer.Deserialize<UpdateOutboundOrderDto>(
            JsonSerializer.Serialize(new
            {
                initialDetail.OrderCode,
                initialDetail.Status
            }), jsonOptions)!;
        (await handler.Handle(new(id, update), default)).Data!.ExpectedDeliveryDate.Should().Be(initialDate);

        update.ExpectedDeliveryDate = initialDetail.CreatedAt.Date.AddDays(4);
        (await handler.Handle(new(id, update), default)).IsSuccess.Should().BeTrue();
        db.ChangeTracker.Clear();
        (await legacyQuery.Handle(new(id), default)).Data!.ExpectedDeliveryDate.Should().Be(update.ExpectedDeliveryDate);

        var clear = JsonSerializer.Deserialize<UpdateOutboundOrderDto>(JsonSerializer.Serialize(new
        {
            initialDetail.OrderCode,
            initialDetail.Status,
            ExpectedDeliveryDate = (DateTime?)null,
        }), jsonOptions)!;
        (await handler.Handle(new(id, clear), default)).IsSuccess.Should().BeTrue();
        db.ChangeTracker.Clear();
        var cleared = (await detailQuery.Handle(new(id), default)).Data!;
        cleared.OutboundDate.Should().Be(originalOutboundDate);
        cleared.ExpectedDeliveryDate.Should().BeNull();
        (await legacyQuery.Handle(new(id), default)).Data!.ExpectedDeliveryDate.Should().BeNull();
    }

    [Fact]
    public void OutboundDeliverySchedule_LegacyDefaultAndExplicitSameDayAreDistinguished()
    {
        var creation = new DateTime(2026, 11, 19, 8, 30, 0, DateTimeKind.Utc);
        var order = new OutboundOrder { CreatedAt = creation, OutboundDate = creation };
        GetOutboundOrdersQueryHandler.Map(order).ExpectedDeliveryDate.Should().BeNull();

        order.OutboundDate = creation.Date;
        GetOutboundOrdersQueryHandler.Map(order).ExpectedDeliveryDate.Should().Be(creation.Date);

        OutboundDeliverySchedule.Write(order, null);
        GetOutboundOrdersQueryHandler.Map(order).ExpectedDeliveryDate.Should().BeNull();
    }
}
