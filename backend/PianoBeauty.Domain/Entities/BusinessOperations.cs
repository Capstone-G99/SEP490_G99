namespace PianoBeauty.Domain.Entities;

public record RepairMaterialPick(
    long RepairPartId,
    long? SparePartLotId,
    int Quantity,
    long? LegacySparePartId = null,
        long? LocationId = null);

public class InstrumentPriceVersion
{
    public long InstrumentPriceVersionId { get; set; }
    public long ModelId { get; set; }
    public string Condition { get; set; } = "New";
    public int Version { get; set; }
    public decimal PurchasePrice { get; set; }
    public decimal? SellingPrice { get; set; }
    public bool IsSurplus { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public InstrumentModel Model { get; set; } = null!;
}

public class SparePartLot
{
    public long SparePartLotId { get; set; }
    public long SparePartId { get; set; }
    public long? ReceivingQuantityEntryId { get; set; }
    public string ContainerName { get; set; } = "";
    public decimal UnitCost { get; set; }
    public int ReceivedQuantity { get; set; }
    public int RemainingQuantity { get; set; }
    public long? LocationId { get; set; }
    public DateTime ReceivedAt { get; set; }
    public int Revision { get; set; }
    public SparePart SparePart { get; set; } = null!;
    public ReceivingQuantityEntry? ReceivingQuantityEntry { get; set; }
}

public class SparePartIssueAllocation
{
    public long RepairMaterialAllocationId { get; set; }
    public long? SparePartIssueItemId { get; set; }
    public SparePartIssueItem? IssueItem { get; set; }
    public long? SparePartLotId { get; set; }
    public long? LocationId { get; set; }
    public int Quantity { get; set; }
    public int? UsedQuantity { get; set; }
    public int ReturnedQuantity { get; set; }
    public int Revision { get; set; }
    public decimal UnitCost { get; set; }
    public SparePartLot Lot { get; set; } = null!;
}

public class RepairMaterialAllocation : SparePartIssueAllocation
{
    public long RepairPartId { get; set; }
    public RepairPart RepairPart { get; set; } = null!;
}

public class InstrumentAssessment
{
    public long InstrumentAssessmentId { get; set; }
    public long InstrumentId { get; set; }
    public long? RepairOrderId { get; set; }
    public bool IsUnrepairable { get; set; }
    public decimal EstimatedCost { get; set; }
    public string Reason { get; set; } = "";
    public string Status { get; set; } = "Pending";
    public long ReportedBy { get; set; }
    public long? ReviewedBy { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ReviewedAt { get; set; }
    public Instrument Instrument { get; set; } = null!;
}

public class MoneySource
{
    public long MoneySourceId { get; set; }
    public string Name { get; set; } = "";
    public string Type { get; set; } = "Cash";
    public bool IsActive { get; set; } = true;
}

public class SalarySetting
{
    public long SalarySettingId { get; set; }
    public long UserId { get; set; }
    public decimal MonthlySalary { get; set; }
    public DateTime EffectiveFrom { get; set; }
    public long ConfiguredBy { get; set; }
    public User User { get; set; } = null!;
}

public class PayrollEntry
{
    public long PayrollEntryId { get; set; }
    public long UserId { get; set; }
    public int Year { get; set; }
    public int Month { get; set; }
    public decimal Amount { get; set; }
    public decimal PaidAmount { get; set; }
    public string SalesChannel { get; set; } = "Unallocated";
    public int Revision { get; set; }
    public User User { get; set; } = null!;
}

public class CashEntry
{
    public long CashEntryId { get; set; }
    public string RequestKey { get; set; } = "";
    public long MoneySourceId { get; set; }
    public string Direction { get; set; } = "In";
    // SalePayment, Refund, Salary, OperatingExpense, PurchasePayment, Other
    public string Category { get; set; } = "Other";
    public string SalesChannel { get; set; } = "Unallocated";
    public decimal Amount { get; set; }
    public DateTime OccurredAt { get; set; }
    public long? OutboundOrderId { get; set; }
    public long? PayrollEntryId { get; set; }
    public string Notes { get; set; } = "";
    public long CreatedBy { get; set; }
    public MoneySource MoneySource { get; set; } = null!;
    public OutboundOrder? Order { get; set; }
    public PayrollEntry? Payroll { get; set; }
}

public class CustomerReturn
{
    public long CustomerReturnId { get; set; }
    public long OutboundOrderItemId { get; set; }
    public string RequestKey { get; set; } = "";
    public string Reason { get; set; } = "";
    public string Status { get; set; } = "Requested";
    public long? LocationId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ReceivedAt { get; set; }
    public long CreatedBy { get; set; }
    public long? ReceivedBy { get; set; }
    public OutboundOrderItem Item { get; set; } = null!;
}

public class StocktakeSession
{
    public long StocktakeSessionId { get; set; }
    public string Title { get; set; } = "";
    public long AssignedTo { get; set; }
    public long CreatedBy { get; set; }
    public string Status { get; set; } = "Assigned";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public long? ReviewedBy { get; set; }
    public List<StocktakeLine> Lines { get; set; } = [];
}

public class StocktakeLine
{
    public long StocktakeLineId { get; set; }
    public long StocktakeSessionId { get; set; }
    public long? InstrumentId { get; set; }
    public long? SparePartLotId { get; set; }
    public long? LocationId { get; set; }
    public int ExpectedQuantity { get; set; }
    public int? CountedQuantity { get; set; }
    public string SnapshotStatus { get; set; } = "";
    public string SnapshotCondition { get; set; } = "";
    public int LotRevision { get; set; }
    public DateTime SnapshotUpdatedAt { get; set; }
    public bool IsDamaged { get; set; }
    public string Notes { get; set; } = "";
    public StocktakeSession Session { get; set; } = null!;
}
