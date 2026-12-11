using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

public sealed class CreateOutboundOrderCommandValidatorTests
{
    private readonly CreateOutboundOrderCommandValidator _validator = new();

    private static CreateOutboundOrderCommand ValidSalesCommand() => new(new CreateOutboundOrderDto
    {
        SalesChannel = "Retail",
        CustomerName = "Nguyen Van A",
        DeliveryAddress = "1 Nguyen Hue",
        PaymentDetails = new OutboundOrderPaymentDetailsDto
        {
            PaymentMethod = "Cash",
            TaxRate = 0,
            DiscountRate = 0
        },
        Items = [new CreateOrderHandoverItemDto { InstrumentId = 10, Quantity = 1 }]
    });

    [Fact]
    public async Task SalesRequest_WithCompleteData_IsValid()
        => (await _validator.ValidateAsync(ValidSalesCommand())).IsValid.Should().BeTrue();

    [Fact]
    public async Task SalesRequest_WithDuplicateInstrument_IsInvalid()
    {
        var command = ValidSalesCommand();
        command.Dto.Items.Add(new CreateOrderHandoverItemDto { InstrumentId = 10, Quantity = 1 });

        (await _validator.ValidateAsync(command)).IsValid.Should().BeFalse();
    }

    [Fact]
    public async Task SalesRequest_WithInstrumentQuantityOtherThanOne_IsInvalid()
    {
        var command = ValidSalesCommand();
        command.Dto.Items[0].Quantity = 2;

        (await _validator.ValidateAsync(command)).IsValid.Should().BeFalse();
    }

    [Fact]
    public async Task SalesRequest_WithAccessoryQuantityZero_IsInvalid()
    {
        var command = ValidSalesCommand();
        command.Dto.Items = [new CreateOrderHandoverItemDto { AccessoryId = 20, Quantity = 0 }];

        (await _validator.ValidateAsync(command)).IsValid.Should().BeFalse();
    }
}
