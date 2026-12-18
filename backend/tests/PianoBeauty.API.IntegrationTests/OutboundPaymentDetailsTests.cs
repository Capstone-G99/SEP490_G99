using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Inventory.Queries;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence.Repositories;

namespace PianoBeauty.API.IntegrationTests;

public partial class BusinessOperationsTests
{
    private static OutboundOrderPaymentDetailsDto PaymentInput() => new()
    {
        CustomerBankAccountNumber = " 00123456789 ",
        CustomerBankName = " Ngân hàng khách hàng ",
        PaymentMethod = "BankTransfer",
        TaxRate = 8.25m,
        DiscountRate = 5.5m,
    };

    [Fact]
    public async Task OutboundPaymentDetails_CreateReloadEditAndStatusUpdatePreservePaymentData()
    {
        await using var db = Database();
        await Seed(db);
        db.Instruments.Add(new Instrument
        {
            InstrumentId = 1,
            ModelId = 1,
            InstrumentTypeId = 1,
            InventoryNumber = "PAYMENT-1",
            Condition = "New",
            Status = "Available",
            LocationId = 1
        });
        await Save(db);
        var uow = new UnitOfWork(db);
        var create = new CreateOrderHandoverDto
        {
            CustomerName = "Khách",
            CustomerPhone = "0912345678",
            DeliveryAddress = "Địa chỉ",
            DeliveryInfo = new() { Latitude = 10.776m, Longitude = 106.703m, GeocodedAddress = "Hồ Chí Minh", AddressDetails = "Căn hộ A12, tầng 12, nhận tại sảnh B" },
            PaymentDetails = PaymentInput(),
            Items = [new() { InstrumentId = 1, SalePrice = 500 }]
        };
        var created = await new CreateOutboundOrderCommandHandler(uow, new Actor(1), new UserRepository(db)).Handle(new(new CreateOutboundOrderDto
        {
            CustomerName = create.CustomerName,
            CustomerPhone = create.CustomerPhone,
            DeliveryAddress = create.DeliveryAddress,
            DeliveryInfo = create.DeliveryInfo,
            PaymentDetails = create.PaymentDetails,
            SalesChannel = create.SalesChannel,
            ExpectedDeliveryDate = create.ExpectedDeliveryDate,
            Notes = create.Notes,
            Items = create.Items
        }), default);
        created.IsSuccess.Should().BeTrue(created.Error);
        var id = created.Data!.OutboundOrderId;
        created.Data.OrderCode.Should().Be($"PXK-{id:D4}");
        db.ChangeTracker.Clear();
        var order = (await new OutboundOrderRepository(db).GetByIdAsync(id))!;
        order.OrderCode.Should().Be($"PXK-{id:D4}");
        order.PaymentDetails!.CustomerBankAccountNumber.Should().Be("00123456789");
        order.PaymentDetails.TaxRate.Should().Be(8.25m);
        order.PaymentDetails.DiscountRate.Should().Be(5.5m);
        GetOutboundOrdersQueryHandler.Map(order).PaymentDetails!.PaymentMethod.Should().Be("BankTransfer");

        var update = new UpdateOutboundOrderDto
        {
            OrderCode = order.OrderCode,
            OutboundDate = order.OutboundDate,
            Status = order.Status,
            PaymentDetails = new()
            {
                PaymentMethod = "Cash",
                TaxRate = 0,
                CustomerBankAccountNumber = "",
                CustomerBankName = "  ",
                DiscountRate = null
            }
        };
        var handler = new UpdateOutboundOrderCommandHandler(uow, new Actor(1));
        (await handler.Handle(new(id, update), default)).IsSuccess.Should().BeTrue();
        db.ChangeTracker.Clear();
        order = (await new OutboundOrderRepository(db).GetByIdAsync(id))!;
        order.PaymentDetails!.PaymentMethod.Should().Be("Cash");
        order.PaymentDetails.TaxRate.Should().Be(0);
        order.PaymentDetails.DiscountRate.Should().BeNull();
        order.PaymentDetails.CustomerBankAccountNumber.Should().BeNull();
        order.PaymentDetails.CustomerBankName.Should().BeNull();
        update.PaymentDetails = null;
        (await handler.Handle(new(id, update), default)).IsSuccess.Should().BeTrue();
        db.ChangeTracker.Clear();
        (await new OutboundOrderRepository(db).GetByIdAsync(id))!.PaymentDetails!.TaxRate.Should().Be(0);
        (await db.OutboundOrderPaymentDetails.CountAsync()).Should().Be(1);
        var handover = await new OrderHandoverRepository(db).GetByIdAsync(id);
        OutboundOrderPaymentDetailsMapping.Read(handover!.OutboundOrder)!.PaymentMethod.Should().Be("Cash");
        var reloaded = await new GetOrderHandoverByIdQueryHandler(new OrderHandoverRepository(db)).Handle(new(id), default);
        reloaded.Data!.PaymentDetails!.TaxRate.Should().Be(0);
        reloaded.Data.DeliveryInfo!.Latitude.Should().Be(10.776m);
        reloaded.Data.DeliveryInfo.Longitude.Should().Be(106.703m);
        reloaded.Data.DeliveryInfo.GeocodedAddress.Should().Be("Hồ Chí Minh");
        reloaded.Data.DeliveryInfo.AddressDetails.Should().Be("Căn hộ A12, tầng 12, nhận tại sảnh B");
        update.DeliveryAddress = "Địa chỉ mới nhập thủ công";
        (await handler.Handle(new(id, update), default)).IsSuccess.Should().BeTrue();
        db.ChangeTracker.Clear();
        var changed = await new GetOrderHandoverByIdQueryHandler(new OrderHandoverRepository(db)).Handle(new(id), default);
        changed.Data!.DeliveryInfo!.Latitude.Should().BeNull();
        changed.Data.DeliveryInfo.Longitude.Should().BeNull();
        changed.Data.DeliveryInfo.AddressDetails.Should().BeNull();
    }

    [Theory]
    [InlineData("-1")]
    [InlineData("100.01")]
    [InlineData("8.123")]
    public void OutboundPaymentDetails_RejectInvalidPercentages(string raw)
    {
        var value = decimal.Parse(raw, System.Globalization.CultureInfo.InvariantCulture);
        var input = PaymentInput();
        input.TaxRate = value;
        new OutboundOrderPaymentDetailsValidator().Validate(input).IsValid.Should().BeFalse();
        input.TaxRate = 8;
        input.DiscountRate = value;
        new OutboundOrderPaymentDetailsValidator().Validate(input).IsValid.Should().BeFalse();
    }

    [Fact]
    public void OutboundPaymentDetails_RequireTaxAndValidMethodButAllowEmptyBankAndDiscount()
    {
        var validator = new OutboundOrderPaymentDetailsValidator();
        var input = new OutboundOrderPaymentDetailsDto { PaymentMethod = "Cash", TaxRate = 0 };
        validator.Validate(input).IsValid.Should().BeTrue();
        input.TaxRate = null;
        validator.Validate(input).IsValid.Should().BeFalse();
        input.TaxRate = 100;
        input.DiscountRate = 0;
        input.PaymentMethod = "BankTransfer";
        validator.Validate(input).IsValid.Should().BeTrue();
        input.PaymentMethod = "Other";
        validator.Validate(input).IsValid.Should().BeFalse();
        input.PaymentMethod = "Cash";
        input.CustomerBankAccountNumber = new string('0', 101);
        validator.Validate(input).IsValid.Should().BeFalse();
        var create = new CreateOrderHandoverDto
        {
            CustomerName = "Khách",
            DeliveryAddress = "Địa chỉ",
            Items = [new() { InstrumentId = 1 }]
        };
        new OrderHandoverInputValidator().Validate(create).IsValid.Should().BeFalse();
        create.PaymentDetails = new()
        {
            PaymentMethod = "Cash",
            TaxRate = 0
        };
        new OrderHandoverInputValidator().Validate(create).IsValid.Should().BeTrue();
    }
}
