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
    public long? FromWarehouseId { get; set; }
    public long? FromLocationId { get; set; }
    public long? ToWarehouseId { get; set; }
    public long? ToLocationId { get; set; }
    public long TransferOutTransactionId { get; set; }
    public long TransferInTransactionId { get; set; }
    public DateTime TransferredAt { get; set; }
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