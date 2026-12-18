using System;
using System.Collections.Generic;
using System.Text.Json;
using FluentValidation;

namespace PianoBeauty.Application.Features.Inventory.DTOs;

public class OrderHandoverSummaryDto
{
    public long OrderHandoverId { get; set; }
    public string HandoverCode { get; set; } = null!;
    public long SaleStaffId { get; set; }
    public string SaleStaffName { get; set; } = null!;
    public string CustomerName { get; set; } = null!;
    public string? CustomerPhone { get; set; }
    public string? DeliveryAddress { get; set; }
    public OrderHandoverDeliveryInfoDto? DeliveryInfo { get; set; }
    public OutboundOrderPaymentDetailsDto? PaymentDetails { get; set; }
    public string SalesChannel { get; set; } = "Retail";
    public DateTime? ExpectedDeliveryDate { get; set; }
    public string Status { get; set; } = "PENDING";
    public string? Notes { get; set; }
    public long? CancelledByUserId { get; set; }
    public long? OutboundOrderId { get; set; }
    public string? OutboundOrderCode { get; set; }
    public int ItemCount { get; set; }
    public int InstrumentCount { get; set; }
    public int AccessoryCount { get; set; }
    public decimal TotalAmount { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class OrderHandoverDetailDto : OrderHandoverSummaryDto
{
    public IReadOnlyList<OrderHandoverItemDto> Items { get; set; } = [];
}

public class OrderHandoverItemDto
{
    public long OrderHandoverItemId { get; set; }
    public long OrderHandoverId { get; set; }
    public long? InstrumentId { get; set; }
    public long? AccessoryId { get; set; }
    public string ItemType { get; set; } = "INSTRUMENT";
    public string? AccessoryCode { get; set; }
    public string? AccessoryName { get; set; }
    public string? Unit { get; set; }
    public int Quantity { get; set; } = 1;
    public string InventoryNumber { get; set; } = null!;
    public string? SerialNumber { get; set; }
    public string? BrandName { get; set; }
    public string? ModelName { get; set; }
    public string? Condition { get; set; }
    public string? InstrumentStatus { get; set; }
    public string? LocationName { get; set; }
    public decimal? SalePrice { get; set; }
    public string? Notes { get; set; }
    public bool RemovedFromHandover { get; set; }
}

public class CreateOrderHandoverDto
{
    public string? HandoverCode { get; set; }
    public string CustomerName { get; set; } = null!;
    public string? CustomerPhone { get; set; }
    public string? DeliveryAddress { get; set; }
    public OrderHandoverDeliveryInfoDto? DeliveryInfo { get; set; }
    public OutboundOrderPaymentDetailsDto? PaymentDetails { get; set; }
    public string SalesChannel { get; set; } = "Retail";
    public DateTime? ExpectedDeliveryDate { get; set; }
    public string? Notes { get; set; }
    public List<CreateOrderHandoverItemDto> Items { get; set; } = [];
}

public class UpdateOrderHandoverDto : CreateOrderHandoverDto
{
}

public class OrderHandoverDeliveryInfoDto
{
    public string? CarrierName { get; set; }
    public string? RecipientName { get; set; }
    public string? RecipientPhone { get; set; }
    public string? RecipientAddress { get; set; }
    public string? TaxOrCccd { get; set; }
    public string? CompanyName { get; set; }
    public string? RecipientEmail { get; set; }
    public string? DeliveryNotes { get; set; }
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    public string? GeocodedAddress { get; set; }
    public string? AddressDetails { get; set; }
}

public sealed class DeliveryCoordinatesValidator : FluentValidation.AbstractValidator<OrderHandoverDeliveryInfoDto>
{
    public DeliveryCoordinatesValidator()
    {
        RuleFor(x => x.Latitude).InclusiveBetween(-90m, 90m);
        RuleFor(x => x.Longitude).InclusiveBetween(-180m, 180m);
        RuleFor(x => x).Must(x => x.Latitude.HasValue == x.Longitude.HasValue)
            .WithMessage("Cần cung cấp đầy đủ vĩ độ và kinh độ.");
        RuleFor(x => x.GeocodedAddress).MaximumLength(1000);
        RuleFor(x => x.AddressDetails).MaximumLength(1000);
    }
}

public static class OrderHandoverDeliveryInfo
{
    private const string StartTag = "[DELIVERY_INFO:";
    private const string EndTag = ":DELIVERY_INFO]";
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public static OrderHandoverDeliveryInfoDto? Read(string? remarks)
    {
        var start = remarks?.IndexOf(StartTag, StringComparison.Ordinal) ?? -1;
        if (start < 0)
        {
            return null;
        }

        start += StartTag.Length;
        var end = remarks!.IndexOf(EndTag, start, StringComparison.Ordinal);
        if (end < 0)
        {
            return null;
        }

        try
        {
            return JsonSerializer.Deserialize<OrderHandoverDeliveryInfoDto>(remarks[start..end], JsonOptions);
        }
        catch (JsonException) { return null; }
    }

    public static string Write(string? remarks, OrderHandoverDeliveryInfoDto info)
    {
        var text = remarks ?? string.Empty;
        var start = text.IndexOf(StartTag, StringComparison.Ordinal);
        var end = start < 0 ? -1 : text.IndexOf(EndTag, start, StringComparison.Ordinal);
        if (end >= 0)
        {
            text = text.Remove(start, end + EndTag.Length - start).Trim();
        }

        var block = $"{StartTag}{JsonSerializer.Serialize(info, JsonOptions)}{EndTag}";
        return string.IsNullOrWhiteSpace(text) ? block : $"{text}\n{block}";
    }

    public static string Apply(string? remarks, CreateOrderHandoverDto dto)
    {
        var info = dto.DeliveryInfo ?? Read(remarks) ?? new();
        if (dto.DeliveryInfo is null && info.RecipientAddress?.Trim() != dto.DeliveryAddress?.Trim())
        {
            ClearLocation(info);
        }

        info.RecipientName = dto.CustomerName.Trim();
        info.RecipientPhone = dto.CustomerPhone?.Trim();
        info.RecipientAddress = dto.DeliveryAddress?.Trim();
        info.CarrierName = string.IsNullOrWhiteSpace(info.CarrierName) ? "Nhân viên giao nhận" : info.CarrierName.Trim();
        info.TaxOrCccd = info.TaxOrCccd?.Trim();
        info.CompanyName = info.CompanyName?.Trim();
        info.RecipientEmail = info.RecipientEmail?.Trim();
        info.DeliveryNotes = info.DeliveryNotes?.Trim();
        return Write(remarks, info);
    }

    public static void ClearLocation(OrderHandoverDeliveryInfoDto info)
    {
        info.Latitude = null;
        info.Longitude = null;
        info.GeocodedAddress = null;
        info.AddressDetails = null;
    }
}

public class CreateOrderHandoverItemDto
{
    public long? InstrumentId { get; set; }
    public long? AccessoryId { get; set; }
    public int Quantity { get; set; } = 1;
    public decimal? SalePrice { get; set; }
    public string? Notes { get; set; }
}
