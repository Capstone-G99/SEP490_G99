namespace PianoBeauty.Application.Features.WarehouseLocations.DTOs;

public class LocationPartStockDto
{
    public long LocationId { get; set; }
    public long? SparePartLotId { get; set; }
    public long SparePartId { get; set; }
    public string PartName { get; set; } = "";
    public string PartCode { get; set; } = "";
    public string ContainerName { get; set; } = "";
    public long? ReceivingQuantityEntryId { get; set; }
    public long? ReceivingRecordId { get; set; }
    public string? ReceivingCode { get; set; }
    public long? PurchaseReceiptId { get; set; }
    public int ReceivedQuantity { get; set; }
    public int RemainingQuantity { get; set; }
    public decimal UnitCost { get; set; }
    public string? BoxCode { get; set; }
    public string? Notes { get; set; }
    public DateTime ReceivedAt { get; set; }
    public List<PartWithdrawalDto> Withdrawals { get; set; } = [];
    public string Unit { get; set; } = "";
    public List<PartStockAdjustmentDto> StockAdjustments { get; set; } = [];
}

public class PartStockAdjustmentDto
{
    public long? SparePartLotId { get; set; }
    public long? SparePartId { get; set; }
    public long? LocationId { get; set; }
    public int Before { get; set; }
    public int After { get; set; }
    public string Status { get; set; } = "";
    public string ReportId { get; set; } = "";
    public string TaskId { get; set; } = "";
    public DateTime AppliedAt { get; set; }
    public string ApprovedBy { get; set; } = "";
}

public class PartWithdrawalDto
{
    public string? OnSiteSlipCode { get; set; }
    public string? WarrantySlipCode { get; set; }
    public long RepairMaterialAllocationId { get; set; }
    public long RepairPartId { get; set; }
    public long RepairDetailId { get; set; }
    public int RepairRound { get; set; }
    public int TotalRepairRounds { get; set; }
    public bool IsCurrentRepairRound { get; set; }
    public string RepairRoundStatus { get; set; } = "";
    public string PartCode { get; set; } = "";
    public string PartName { get; set; } = "";
    public long RepairOrderId { get; set; }
    public string TechnicianName { get; set; } = "";
    public string Status { get; set; } = "";
    public int Quantity { get; set; }
    public decimal UnitCost { get; set; }
    public int? UsedQuantity { get; set; }
    public int ReturnedQuantity { get; set; }
    public DateTime IssuedAt { get; set; }
    public bool IsIssuedAtEstimated { get; set; }
    public DateTime? ReturnedAt { get; set; }
}
