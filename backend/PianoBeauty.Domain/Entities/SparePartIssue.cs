namespace PianoBeauty.Domain.Entities;

public sealed class SparePartIssue
{
    public const string Workshop = "Workshop";
    public const string OnSite = "OnSite";
    public const string Warranty = "Warranty";
    public const string Pending = "PendingIssue";
    public const string Issued = "Issued";
    public const string Closed = "Closed";
    public const string Cancelled = "Cancelled";

    public string SparePartIssueId { get; set; } = Guid.NewGuid().ToString("N");
    public string SlipCode { get; set; } = null!;
    public string Source { get; set; } = null!;
    public string Status { get; set; } = Pending;
    public long? RepairDetailId { get; set; }
    public long? DispatchOrderId { get; set; }
    public string? WarrantyRepairTicketId { get; set; }
    public long? CreatedByUserId { get; set; }
    public long? IssuedByUserId { get; set; }
    public long? TechnicianId { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? IssuedAt { get; set; }
    public int Revision { get; set; }
    public List<SparePartIssueItem> Items { get; set; } = [];
}

public sealed class SparePartIssueItem
{
    public long SparePartIssueItemId { get; set; }
    public string SparePartIssueId { get; set; } = null!;
    public SparePartIssue Issue { get; set; } = null!;
    public long SparePartId { get; set; }
    public SparePart SparePart { get; set; } = null!;
    public long? RepairPartId { get; set; }
    public decimal RequestedQuantity { get; set; }
    public int IssuedQuantity { get; set; }
    public List<SparePartIssueAllocation> Allocations { get; set; } = [];
}

public sealed class WarrantyRepairTicket
{
    public string WarrantyRepairTicketId { get; set; } = Guid.NewGuid().ToString("N");
    public string TicketCode { get; set; } = null!;
    public long OutboundOrderItemId { get; set; }
    public OutboundOrderItem OutboundOrderItem { get; set; } = null!;
    public long RequestedByUserId { get; set; }
    public long TechnicianId { get; set; }
    public User Technician { get; set; } = null!;
    public string IssueDescription { get; set; } = null!;
    public string Status { get; set; } = "Assigned";
    public string? Result { get; set; }
    public DateTime RequestedAt { get; set; }
    public DateTime? ReportedAt { get; set; }
    public int Revision { get; set; }
    public SparePartIssue? Issue { get; set; }
}
