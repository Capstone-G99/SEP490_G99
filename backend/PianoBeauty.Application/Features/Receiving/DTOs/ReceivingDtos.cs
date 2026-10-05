using System;

namespace PianoBeauty.Application.Features.Receiving.DTOs;

/// <summary>Payload to create a new <c>ReceivingRecord</c> header (UC-57).</summary>
public class CreateReceivingRecordDto
{
    public long? SupplierId { get; set; }
    public long? BatchId { get; set; }
    public long WarehouseId { get; set; }
    public string? Notes { get; set; }
    public DateTime? ReceivedDate { get; set; }
}

/// <summary>Payload to add an instrument line to a <c>ReceivingRecord</c> (UC-58).</summary>
public class AddReceivingInstrumentDto
{
    public long InstrumentTypeId { get; set; }
    public long ModelId { get; set; }
    public string? SerialNumber { get; set; }
    public string? Color { get; set; }
    public string? Size { get; set; }
    public string Condition { get; set; } = null!;
    public decimal PurchasePrice { get; set; }
    public decimal CurrentCostPrice { get; set; }
    public string? Notes { get; set; }
}

/// <summary>Outbound view of a receiving record header (UC-56).</summary>
public class ReceivingRecordDto
{
    public long ReceivingRecordId { get; set; }
    public string ReceivingCode { get; set; } = null!;
    public long? SupplierId { get; set; }
    public string? SupplierName { get; set; }
    public long? BatchId { get; set; }
    public string? BatchCode { get; set; }
    public long WarehouseId { get; set; }
    public string? WarehouseName { get; set; }
    public string? Notes { get; set; }
    public string Status { get; set; } = null!;
    public long CreatedBy { get; set; }
    public string? CreatedByUsername { get; set; }
    public DateTime ReceivedDate { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public IReadOnlyList<ReceivingInstrumentDto> Instruments { get; set; } = Array.Empty<ReceivingInstrumentDto>();
    public ReceivingInspectionDto? LatestInspection { get; set; }
}

/// <summary>Lightweight receiving-record projection for grid/list screens.
/// Deliberately omits the instrument lines and inspection detail to avoid N+1
/// loading; use <c>GetReceivingRecordByIdQuery</c> for the full aggregate.</summary>
public class ReceivingRecordSummaryDto
{
    public long ReceivingRecordId { get; set; }
    public string ReceivingCode { get; set; } = null!;
    public long? SupplierId { get; set; }
    public long? BatchId { get; set; }
    public long WarehouseId { get; set; }
    public string? Notes { get; set; }
    public string Status { get; set; } = null!;
    public long CreatedBy { get; set; }
    public DateTime ReceivedDate { get; set; }
    public DateTime CreatedAt { get; set; }
}

/// <summary>Outbound view of a single instrument line within a receiving record.</summary>
public class ReceivingInstrumentDto
{
    public long ReceivingInstrumentId { get; set; }
    public long ReceivingRecordId { get; set; }
    public long InstrumentTypeId { get; set; }
    public string? InstrumentTypeName { get; set; }
    public long ModelId { get; set; }
    public string? ModelName { get; set; }
    public string? SerialNumber { get; set; }
    public string? Color { get; set; }
    public string? Size { get; set; }
    public string Condition { get; set; } = null!;
    public decimal PurchasePrice { get; set; }
    public decimal CurrentCostPrice { get; set; }
    public string InspectionResult { get; set; } = null!;
    public string? DiscrepancyReason { get; set; }
    public string? Notes { get; set; }
    public long? MaterialisedInstrumentId { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

/// <summary>Outbound view of the final receiving inspection result.</summary>
public class ReceivingInspectionDto
{
    public long ReceivingInspectionId { get; set; }
    public long ReceivingRecordId { get; set; }
    public long InspectorId { get; set; }
    public string? InspectorUsername { get; set; }
    public string Result { get; set; } = null!;
    public DateTime InspectionDate { get; set; }
    public string? DiscrepancySummary { get; set; }
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; }
}
