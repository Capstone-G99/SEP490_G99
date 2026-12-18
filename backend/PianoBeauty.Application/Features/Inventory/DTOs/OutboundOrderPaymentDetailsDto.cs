using FluentValidation;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Inventory.DTOs;

public class OutboundOrderPaymentDetailsDto
{
    public string? CustomerBankAccountNumber { get; set; }
    public string? CustomerBankName { get; set; }
    public string? PaymentMethod { get; set; }
    public decimal? TaxRate { get; set; }
    public decimal? DiscountRate { get; set; }
}

public sealed class OutboundOrderPaymentDetailsValidator : AbstractValidator<OutboundOrderPaymentDetailsDto>
{
    public OutboundOrderPaymentDetailsValidator()
    {
        RuleFor(x => x.CustomerBankAccountNumber).MaximumLength(100);
        RuleFor(x => x.CustomerBankName).MaximumLength(255);
        RuleFor(x => x.PaymentMethod).NotEmpty().Must(value => value is "Cash" or "BankTransfer")
            .WithMessage("Phương thức thanh toán phải là Tiền mặt hoặc Chuyển khoản.");
        RuleFor(x => x.TaxRate).NotNull().WithMessage("Vui lòng nhập thuế suất.")
            .Must(value => !value.HasValue || IsPercentage(value.Value))
            .WithMessage("Thuế suất phải từ 0 đến 100%, có tối đa 2 chữ số thập phân.");
        RuleFor(x => x.DiscountRate).Must(value => !value.HasValue || IsPercentage(value.Value))
            .WithMessage("Tỷ lệ chiết khấu phải từ 0 đến 100%, có tối đa 2 chữ số thập phân.");
    }

    private static bool IsPercentage(decimal value)
    {
        return value is >= 0 and <= 100 && decimal.Round(value, 2) == value;
    }
}

public static class OutboundOrderPaymentDetailsMapping
{
    public static OutboundOrderPaymentDetailsDto? Read(OutboundOrder? order)
    {
        return order?.PaymentDetails is { } details ? new()
        {
            CustomerBankAccountNumber = details.CustomerBankAccountNumber,
            CustomerBankName = details.CustomerBankName,
            PaymentMethod = details.PaymentMethod,
            TaxRate = details.TaxRate,
            DiscountRate = details.DiscountRate,
        } : null;
    }

    public static void Apply(OutboundOrder order, OutboundOrderPaymentDetailsDto? input)
    {
        if (input is null)
        {
            return;
        }

        var details = order.PaymentDetails ??= new()
        {
            OutboundOrder = order,
            OutboundOrderId = order.OutboundOrderId
        };
        details.CustomerBankAccountNumber = NullIfEmpty(input.CustomerBankAccountNumber);
        details.CustomerBankName = NullIfEmpty(input.CustomerBankName);
        details.PaymentMethod = input.PaymentMethod!;
        details.TaxRate = input.TaxRate!.Value;
        details.DiscountRate = input.DiscountRate;
    }

    private static string? NullIfEmpty(string? value)
    {
        return string.IsNullOrWhiteSpace(value) ? null : value.Trim();
    }
}
