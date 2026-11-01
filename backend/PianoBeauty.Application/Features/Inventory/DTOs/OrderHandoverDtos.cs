using System;
using System.Collections.Generic;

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
    public string SalesChannel { get; set; } = "Retail";
    public DateTime? ExpectedDeliveryDate { get; set; }
    public string? Notes { get; set; }
    public List<CreateOrderHandoverItemDto> Items { get; set; } = [];
}

public class UpdateOrderHandoverDto : CreateOrderHandoverDto
{
}

public class CreateOrderHandoverItemDto
{
    public long? InstrumentId { get; set; }
    public long? AccessoryId { get; set; }
    public int Quantity { get; set; } = 1;
    public decimal? SalePrice { get; set; }
    public string? Notes { get; set; }
}

