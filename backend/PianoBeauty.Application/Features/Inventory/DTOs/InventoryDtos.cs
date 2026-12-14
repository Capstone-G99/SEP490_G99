using System;

namespace PianoBeauty.Application.Features.Inventory.DTOs;

/// <summary>Payload to move one instrument to another warehouse location (UC-15, UC-16).</summary>
public class TransferInventoryDto
{
    public long InstrumentId { get; set; }
    public long ToLocationId { get; set; }
    public string? Notes { get; set; }
}

/// <summary>
/// Outbound view of a completed transfer. Carries the identifiers of the paired
/// append-only <c>TransferOut</c> / <c>TransferIn</c> transactions so the caller
/// can verify the movement in the instrument history.
/// </summary>
public class TransferInventoryResultDto
{
    public long InstrumentId { get; set; }
    public string InventoryNumber { get; set; } = null!;
    public long? FromLocationId { get; set; }
    public long? ToLocationId { get; set; }
    public long TransferOutTransactionId { get; set; }
    public long TransferInTransactionId { get; set; }
    public DateTime TransferredAt { get; set; }
}

/// <summary>
/// Payload to issue one or more individually tracked instruments from inventory. Sales and
/// customer data deliberately remain outside this bounded context; the optional
/// reference is the external document that authorised the warehouse issue.
/// </summary>
public class CreateOutboundTransactionDto
{
    public List<long> InstrumentIds { get; set; } = [];
    public string ReferenceDocument { get; set; } = null!;
}

/// <summary>Result of a completed multi-instrument outbound issue.</summary>
public class OutboundTransactionResultDto
{
    public string ReferenceDocument { get; set; } = null!;
    public long PerformedBy { get; set; }
    public DateTime IssuedAt { get; set; }
    public IReadOnlyList<OutboundTransactionItemResultDto> Items { get; set; } = [];
}

/// <summary>One instrument movement created within an outbound order.</summary>
public class OutboundTransactionItemResultDto
{
    public long InventoryTransactionId { get; set; }
    public long InstrumentId { get; set; }
    public string InventoryNumber { get; set; } = null!;
    public long FromLocationId { get; set; }
}

public class OutboundOrderSummaryDto
{
    public bool AllInstrumentsMissing { get; set; }
    public OutboundOrderPaymentDetailsDto? PaymentDetails { get; set; }
    public long? DispatchOrderId { get; set; }
    public string SalesChannel { get; set; } = "Unclassified";
    public bool IsLiquidation { get; set; }
    public long OutboundOrderId { get; set; }
    public string OrderCode { get; set; } = null!;
    public DateTime OutboundDate { get; set; }
    public DateTime? ExpectedDeliveryDate { get; set; }
    public DateTime? IssuedAt { get; set; }
    public string Status { get; set; } = null!;
    public string? ReturnStatus { get; set; }
    public int ItemCount { get; set; }
    public int AccessoryCount { get; set; }
    public long CreatedBy { get; set; }
    public string? CreatedByName { get; set; }
    public string? CustomerName { get; set; }
    public string? CustomerPhone { get; set; }
    public string? DeliveryAddress { get; set; }
    public List<long> InstrumentIds { get; set; } = [];
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public string? SaleProductsUpdatedAt { get; set; }
    public long? AssignedTo { get; set; }
    public string? AssignedStaffName { get; set; }
    public List<string> RepairTechnicianNames { get; set; } = [];
    public bool RequiresTechnician { get; set; }
    public int RestockPendingCount { get; set; }
}

public class CreateOutboundOrderDto
{
    public string SalesChannel { get; set; } = "Retail";
    public bool IsLiquidation { get; set; }
    public List<long> InstrumentIds { get; set; } = [];
    public string? ReferenceDocument { get; set; }
    public long AssignedTo { get; set; }
    public long? HandoverId { get; set; }
    public long? TechnicianId { get; set; }
    // UC3.1 sales-order fields. The legacy assignment fields above remain for
    // compatibility with the warehouse-oriented create screen.
    public string? HandoverCode { get; set; }
    public string? CustomerName { get; set; }
    public string? CustomerPhone { get; set; }
    public string? DeliveryAddress { get; set; }
    public OrderHandoverDeliveryInfoDto? DeliveryInfo { get; set; }
    public OutboundOrderPaymentDetailsDto? PaymentDetails { get; set; }
    public DateTime? ExpectedDeliveryDate { get; set; }
    public string? Notes { get; set; }
    public List<CreateOrderHandoverItemDto> Items { get; set; } = [];
}

public class UpdateOutboundOrderDto
{
    private DateTime? expectedDeliveryDate;

    public string OrderCode { get; set; } = null!;
    public DateTime? OutboundDate { get; set; }
    public DateTime? ExpectedDeliveryDate
    {
        get => expectedDeliveryDate;
        set
        {
            expectedDeliveryDate = value;
            HasExpectedDeliveryDate = true;
        }
    }
    internal bool HasExpectedDeliveryDate { get; private set; }
    public string Status { get; set; } = null!;
    public long? AssignedTo { get; set; }
    public long? TechnicianId { get; set; }
    public List<UpdateOutboundOrderItemDto>? Items { get; set; }
    public List<UpdateOutboundAccessoryItemDto>? AccessoryItems { get; set; }
    public List<long>? InstrumentIds { get; set; }
    public string? CustomerName { get; set; }
    public string? CustomerPhone { get; set; }
    public string? DeliveryAddress { get; set; }
    public OrderHandoverDeliveryInfoDto? DeliveryInfo { get; set; }
    public OutboundOrderPaymentDetailsDto? PaymentDetails { get; set; }
    public string? Notes { get; set; }
    public List<OutboundAccessoryItemDto>? Accessories { get; set; }
}

public class OutboundAccessoryItemDto
{
    public long AccessoryId { get; set; }
    public int Quantity { get; set; }
    public decimal? SalePrice { get; set; }
    public string? Notes { get; set; }
}

public class UpdateOutboundOrderItemDto
{
    public long OutboundOrderItemId { get; set; }
    public string? Status { get; set; }
    public string? Notes { get; set; }
}

public class UpdateOutboundAccessoryItemDto
{
    public long OrderHandoverItemId { get; set; }
    public string? Status { get; set; }
    public int? AvailableQuantity { get; set; }
    public string? Notes { get; set; }
}

public class SwapOutboundOrderItemDto
{
    public long TargetItemId { get; set; }
    public long ReplacementInstrumentId { get; set; }
    public string? Reason { get; set; }
}

public class OutboundOrderDetailDto : OutboundOrderSummaryDto
{
    public string? CancellationReason { get; set; }
    public string? SaleNotes { get; set; }
    public IReadOnlyList<OutboundOrderItemDto> Items { get; set; } = [];
    public IReadOnlyList<OutboundOrderItemDto> AllItems { get; set; } = [];
    public OrderHandoverDeliveryInfoDto? DeliveryInfo { get; set; }
    public string? Notes { get; set; }
    public IReadOnlyList<OutboundAccessoryItemDto> Accessories { get; set; } = [];
}

public class OutboundOrderItemDto
{
    public decimal? SalePrice { get; set; }
    public decimal? CostPrice { get; set; }
    public decimal? PurchasePrice { get; set; }
    public decimal? CurrentCostPrice { get; set; }
    public bool WasIssued { get; set; }
    public long OutboundOrderItemId { get; set; }
    public long InstrumentId { get; set; }
    public string InventoryNumber { get; set; } = null!;
    public string? SerialNumber { get; set; }
    public string? ModelName { get; set; }
    public string? MakerName { get; set; }
    public string? Condition { get; set; }
    public string? InstrumentStatus { get; set; }
    public long FromLocationId { get; set; }
    public long? InventoryTransactionId { get; set; }
    public string? Status { get; set; }
    public string? Notes { get; set; }
    public long? ReplacedByItemId { get; set; }
    public long? RepairOrderId { get; set; }
    public string? RepairStatus { get; set; }
    public long? RepairTechnicianId { get; set; }
    public string? RepairTechnicianName { get; set; }
    public bool RepairReportHasParts { get; set; }
    public bool RemovedFromHandover { get; set; }
    public bool RestockPending { get; set; }
    public bool Restocked { get; set; }
    public List<OutboundOrderItemDto> ReplacementHistory { get; set; } = [];
}

/// <summary>Payload to record a one-off stock adjustment outside a stocktake (UC-62, UC-63, UC-64).</summary>
public class CreateStockAdjustmentDto
{
    public long InstrumentId { get; set; }

    /// <summary><c>Damaged</c> (UC-62) or <c>Lost</c> (UC-63).</summary>
    public string AdjustmentType { get; set; } = null!;

    /// <summary>Always 1 in v1 — the transaction log has no quantity column.</summary>
    public int Quantity { get; set; } = 1;

    public string Reason { get; set; } = null!;
}

/// <summary>Payload to reject a pending adjustment (UC-67).</summary>
public class RejectStockAdjustmentDto
{
    public string RejectionReason { get; set; } = null!;
}

/// <summary>
/// Flat projection of one append-only <c>InventoryTransaction</c> row for the
/// movement search screen (specs/api-contracts.md §4.4). Resolves the warehouse /
/// location / actor navigation to display codes so the FE never has to join.
/// </summary>
public class InventoryTransactionDto
{
    public long InventoryTransactionId { get; set; }
    public long InstrumentId { get; set; }
    public string InventoryNumber { get; set; } = null!;

    /// <summary>
    /// One of the values actually written by the code:
    /// <c>Receipt</c>, <c>TransferOut</c>, <c>TransferIn</c>, <c>Adjustment</c>.
    /// </summary>
    public string TransactionType { get; set; } = null!;

    public long? FromLocationId { get; set; }
    public string? FromLocationCode { get; set; }
    public string? FromLocationLabel { get; set; }
    public long? ToLocationId { get; set; }
    public string? ToLocationCode { get; set; }
    public string? ToLocationLabel { get; set; }
    public string? ReferenceType { get; set; }
    public long? ReferenceId { get; set; }
    public long PerformedBy { get; set; }
    public string? PerformedByUsername { get; set; }
    public string? PerformedByFullName { get; set; }
    public DateTime TransactionDate { get; set; }
    public string? Notes { get; set; }
}

/// <summary>
/// One chronological row of the per-instrument history timeline
/// (FE1.2 / UC-06, specs/api-contracts.md §3.5).
/// </summary>
public class InstrumentHistoryEntryDto
{
    public long InventoryTransactionId { get; set; }
    public string TransactionType { get; set; } = null!;

    /// <summary>Human-readable origin, e.g. <c>Main Warehouse / A-02</c>; null when the row has no origin.</summary>
    public string? FromLocation { get; set; }

    /// <summary>Human-readable destination, e.g. <c>Service / B-01</c>; null when the row has no destination.</summary>
    public string? ToLocation { get; set; }

    public string? PerformedByUsername { get; set; }
    public DateTime OccurredAt { get; set; }
    public string? Notes { get; set; }
    public string? ReferenceType { get; set; }
    public long? ReferenceId { get; set; }
}

/// <summary>Outbound view of a single stock adjustment, including its review outcome.</summary>
public class StockAdjustmentDto
{
    public long StockAdjustmentId { get; set; }
    public string AdjustmentCode { get; set; } = null!;
    public long InstrumentId { get; set; }
    public string? InstrumentInventoryNumber { get; set; }
    public string AdjustmentType { get; set; } = null!;
    public int Quantity { get; set; }
    public string Reason { get; set; } = null!;
    public string Status { get; set; } = null!;
    public long CreatedBy { get; set; }
    public string? CreatedByUsername { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public long? ReviewedBy { get; set; }
    public string? ReviewedByUsername { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public string? RejectionReason { get; set; }
    public long? ReferenceTransactionId { get; set; }
}

/// <summary>
/// Lightweight adjustment projection for grid/list screens. Deliberately omits
/// the instrument and reviewer navigation to avoid N+1 loading; use
/// <c>GetStockAdjustmentByIdQuery</c> for the full detail.
/// </summary>
public class StockAdjustmentSummaryDto
{
    public long StockAdjustmentId { get; set; }
    public string AdjustmentCode { get; set; } = null!;
    public long InstrumentId { get; set; }
    public string AdjustmentType { get; set; } = null!;
    public int Quantity { get; set; }
    public string Reason { get; set; } = null!;
    public string Status { get; set; } = null!;
    public long CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; }
    public long? ReviewedBy { get; set; }
    public DateTime? ReviewedAt { get; set; }
}
