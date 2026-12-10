using System;
using System.Collections.Generic;

namespace PianoBeauty.Domain.Entities;

public class OrderHandover
{
    public long OrderHandoverId { get; set; }
    public string HandoverCode { get; set; } = null!;
    public long SaleStaffId { get; set; }
    public string CustomerName { get; set; } = null!;
    public string? CustomerPhone { get; set; }
    public string? DeliveryAddress { get; set; }
    public string SalesChannel { get; set; } = "Retail";
    public DateTime? ExpectedDeliveryDate { get; set; }
    public string Status { get; set; } = "PENDING";
    public string? Notes { get; set; }
    public long? OutboundOrderId { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public User SaleStaff { get; set; } = null!;
    public OutboundOrder? OutboundOrder { get; set; }
    public ICollection<OrderHandoverItem> Items { get; set; } = new List<OrderHandoverItem>();
}

public class OrderHandoverItem
{
    public long OrderHandoverItemId { get; set; }
    public long OrderHandoverId { get; set; }
    public long? InstrumentId { get; set; }
    public long? AccessoryId { get; set; }
    public int Quantity { get; set; } = 1;
    public decimal? SalePrice { get; set; }
    public string? Notes { get; set; }

    public OrderHandover OrderHandover { get; set; } = null!;
    public Instrument? Instrument { get; set; }
    public Accessory? Accessory { get; set; }
}

