using System;

namespace PianoBeauty.Application.Features.Receiving.DTOs;

/// <summary>Payload to create a new <c>ReceivingRecord</c> header (UC-57).</summary>
public class CreateReceivingRecordDto
{
    public long? SupplierId { get; set; }
    public long? BatchId { get; set; }

    /// <summary>
    /// Mã Commercial Invoice phát sinh phiếu nhập này (nullable). Dùng cho luồng
    /// nhập kho từ hóa đơn thương mại, nơi không có PO (Batch) đi kèm.
    /// </summary>
    public string? InvoiceNo { get; set; }

    /// <summary>Số hợp đồng mua bán liên quan (lấy từ hóa đơn thương mại).</summary>
    public string? ContractNo { get; set; }

    public string? Notes { get; set; }
    public DateTime? ReceivedDate { get; set; }
    public long? AssignedTechnicianId { get; set; }
    public string? PortOfLoading { get; set; }
    public string? PortOfDischarge { get; set; }
    public string? ContainerName { get; set; }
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
    public bool? IsRepairable { get; set; }

    /// <summary>
    /// Ô lưu kho đích của dòng nhạc cụ. Bắt buộc phải có (và là location
    /// active, <c>LocationType = INSTRUMENT</c>) trước khi Business Owner tạo
    /// được phiếu xếp kho (UC-58A).
    /// </summary>
    public long? LocationId { get; set; }

    /// <summary>Năm sản xuất (nullable).</summary>
    public int? Year { get; set; }

    /// <summary>Xuất xứ (nullable).</summary>
    public string? Origin { get; set; }
}

public class ReceivingItemDetailDto
{
    public string? SerialNumber { get; set; }
    public int? Year { get; set; }
    public string? Origin { get; set; }
    public long? LocationId { get; set; }
    public bool? IsRepairable { get; set; }
}

/// <summary>One partial arrival of a PO item, for example 5 units in container A.</summary>
public class AddReceivingQuantityEntryDto
{
    public long? BatchItemId { get; set; }
    public long? InstrumentTypeId { get; set; }
    public string? InstrumentTypeName { get; set; }
    public long? ModelId { get; set; }
    public long? LocationId { get; set; }
    public string? ModelName { get; set; }
    public string? InstrumentName { get; set; }
    public string ContainerName { get; set; } = null!;
    public int Quantity { get; set; }
    public List<ReceivingItemDetailDto> Items { get; set; } = new();
    public string? Notes { get; set; }
    public DateTime? ReceivedAt { get; set; }
    public bool? IsSparePart { get; set; }
    public long? SparePartId { get; set; }
    public string? PartName { get; set; }
    public string? Condition { get; set; }

    /// <summary>
    /// Đơn giá nhập (VNĐ) cho dòng đợt nhận. Chỉ dùng khi phiếu nhập KHÔNG gắn
    /// PO (luồng hóa đơn thương mại) — khi đó không có bảng giá PO để đối chiếu
    /// nên giá khai trên hóa đơn là nguồn duy nhất.
    /// </summary>
    public decimal? PurchaseUnitPrice { get; set; }
}

public class UpdateReceivingQuantityEntryDto
{
    public string ContainerName { get; set; } = null!;
    public int Quantity { get; set; }
    public long? LocationId { get; set; }
    public string? Notes { get; set; }
    public DateTime? ReceivedAt { get; set; }
    public List<ReceivingItemDetailDto> Items { get; set; } = new();
    public bool? IsSparePart { get; set; }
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
    /// <summary>Mã Commercial Invoice phát sinh phiếu nhập (luồng hóa đơn thương mại).</summary>
    public string? InvoiceNo { get; set; }
    /// <summary>Số hợp đồng mua bán liên quan (lấy từ hóa đơn thương mại).</summary>
    public string? ContractNo { get; set; }
    public long? ParentBatchId { get; set; }
    public string? ParentBatchCode { get; set; }
    public string? Notes { get; set; }
    public string Status { get; set; } = null!;
    public long CreatedBy { get; set; }
    public string? CreatedByUsername { get; set; }
    public long? AssignedTechnicianId { get; set; }
    public string? AssignedTechnicianName { get; set; }
    public string? AssignedTechnicianUsername { get; set; }
    public string? PortOfLoading { get; set; }
    public string? PortOfDischarge { get; set; }
    public string? ContainerName { get; set; }
    public decimal? CifTotal { get; set; }
    public DateTime ReceivedDate { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public IReadOnlyList<ReceivingInstrumentDto> Instruments { get; set; } = Array.Empty<ReceivingInstrumentDto>();
    public IReadOnlyList<ReceivingQuantityEntryDto> QuantityEntries { get; set; } = Array.Empty<ReceivingQuantityEntryDto>();
    public ReceivingInspectionDto? LatestInspection { get; set; }
    public IReadOnlyList<ReceivingQuantityComparisonDto> QuantityComparisons { get; set; } = Array.Empty<ReceivingQuantityComparisonDto>();
    public IReadOnlyList<ReceivingBatchItemDto> BatchItems { get; set; } = Array.Empty<ReceivingBatchItemDto>();
    public IReadOnlyList<InvoiceReceivedItemDto>? Items { get; set; }
    public bool CanRecoverInvoiceDeduction { get; set; }
}

public sealed record InvoiceReceivedItemDto(
    string Category,
        string UsedInstrument,
        int Quantity,
        long? LocationId,
        string? LocationLabelAtReceiving,
    decimal Price,
        string? Maker = null,
        string? ModelNo = null,
        string? SerialNo = null,
        string? Condition = null,
    bool IsExtra = false);

public class ReceivingBatchItemDto
{
    public long BatchItemId { get; set; }
    public string Condition { get; set; } = null!;
    public long InstrumentTypeId { get; set; }
    public long ModelId { get; set; }
    public string? InstrumentName { get; set; }
    public int Quantity { get; set; }
    public decimal ProposedPurchasePrice { get; set; }
    public long? SparePartId { get; set; }
    public string? SparePartCode { get; set; }
    public string? SparePartCategory { get; set; }
    public bool IsSparePart { get; set; }
    public int? PackageQuantity { get; set; }
    public int? QuantityPerPackage { get; set; }
}

public class ReceivingQuantityComparisonDto
{
    public long? BatchItemId { get; set; }
    public long InstrumentTypeId { get; set; }
    public string? InstrumentTypeName { get; set; }
    public long ModelId { get; set; }
    public string? ModelName { get; set; }
    public string? InstrumentName { get; set; }
    public int OrderedQuantity { get; set; }
    public int ActualQuantity { get; set; }
    public int Difference { get; set; }
    public string Status { get; set; } = null!;
    public bool IsSparePart { get; set; }
    public long? SparePartId { get; set; }
    public string? SparePartCode { get; set; }
    public string? SparePartCategory { get; set; }
    public int? PackageQuantity { get; set; }
    public int? QuantityPerPackage { get; set; }
}

public class ReceivingQuantityEntryDto
{
    public decimal? UnitPrice { get; set; }
    public long ReceivingQuantityEntryId { get; set; }
    public long ReceivingRecordId { get; set; }
    public long? BatchItemId { get; set; }
    public long InstrumentTypeId { get; set; }
    public long ModelId { get; set; }
    public long? LocationId { get; set; }
    public string? LocationCode { get; set; }
    public string? LocationName { get; set; }
    public string? ModelName { get; set; }
    public string? InstrumentName { get; set; }
    public string ContainerName { get; set; } = null!;
    public int Quantity { get; set; }
    public string? Notes { get; set; }
    public DateTime ReceivedAt { get; set; }
    public long CreatedBy { get; set; }
    public string? CreatedByUsername { get; set; }
    public DateTime CreatedAt { get; set; }
    public bool IsSparePart { get; set; }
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
    public string? BatchCode { get; set; }
    public string? InvoiceNo { get; set; }
    public string? ContractNo { get; set; }
    public long? ParentBatchId { get; set; }
    public string? ParentBatchCode { get; set; }
    public string? Notes { get; set; }
    public string Status { get; set; } = null!;
    public long CreatedBy { get; set; }
    public string? PortOfLoading { get; set; }
    public string? PortOfDischarge { get; set; }
    public string? ContainerName { get; set; }
    public DateTime ReceivedDate { get; set; }
    public DateTime CreatedAt { get; set; }
}

/// <summary>Outbound view of a single instrument line within a receiving record.</summary>
public class ReceivingInstrumentDto
{
    public bool IsSurplus { get; set; }
    public long ReceivingInstrumentId { get; set; }
    public long ReceivingRecordId { get; set; }
    public long InstrumentTypeId { get; set; }
    public string? InstrumentTypeName { get; set; }
    public long ModelId { get; set; }
    public string? ModelName { get; set; }
    public string? SerialNumber { get; set; }
    public int? Year { get; set; }
    public string? Origin { get; set; }
    public long? LocationId { get; set; }
    public string? LocationCode { get; set; }
    public string? LocationName { get; set; }
    public string? Color { get; set; }
    public string? Size { get; set; }
    public string Condition { get; set; } = null!;
    public decimal PurchasePrice { get; set; }
    public decimal CurrentCostPrice { get; set; }
    public string InspectionResult { get; set; } = null!;
    public string? DiscrepancyReason { get; set; }
    public string? Notes { get; set; }
    public long? MaterialisedInstrumentId { get; set; }
    public bool? IsRepairable { get; set; }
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

public class ValidateReceivingSerialsDto
{
    public List<string> SerialNumbers { get; set; } = new();
    public long? CurrentEntryId { get; set; }
}

public class ValidateReceivingSerialsResultDto
{
    public bool IsValid { get; set; }
    public List<string> Errors { get; set; } = new();
    public List<string> DuplicatedSerials { get; set; } = new();
    public List<string> ExistingSerialsInDb { get; set; } = new();
}

public class AssignReceivingTechnicianDto
{
    public long? TechnicianId { get; set; }
}
