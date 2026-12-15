using PianoBeauty.Application.Common.Models;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Repairs.DTOs;

public class RepairOrderDto
{
    public bool IsSourceCancelled => Notes?.Contains(RepairCancellation.CancelledMarker, StringComparison.Ordinal) == true;
    public bool CanContinueAfterCancellation => Notes?.Contains(RepairCancellation.ContinueMarker, StringComparison.Ordinal) == true;
    public long RepairOrderId { get; set; }
    public long? RepairAssignmentId { get; set; }
    public DateTime? Deadline { get; set; }
    public string? OverdueReason { get; set; }
    public bool IsUnassigned { get; set; }
    public DateTime? OverdueRequestedAt { get; set; }
    public long? SourceOutboundOrderId { get; set; }
    public string? SourceOutboundOrderCode { get; set; }
    public string? SourceHandoverCode { get; set; }
    public long InstrumentId { get; set; }
    public string InventoryNumber { get; set; } = string.Empty;
    public string? SerialNumber { get; set; }
    public string? ModelName { get; set; }
    public string? MakerName { get; set; }
    public string? InstrumentCondition { get; set; }
    public string? LocationCode { get; set; }
    public string? LocationName { get; set; }
    public string? LocationZone { get; set; }
    public string? LocationAisle { get; set; }
    public string? LocationRack { get; set; }
    public long TechnicianId { get; set; }
    public string TechnicianName { get; set; } = string.Empty;
    public string TechnicianUsername { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string? LatestRepairType { get; set; }
    public bool IsMaterialsIssued { get; set; }
    public DateTime? MaterialsIssuedAt { get; set; }
    public DateTime? StartDate { get; set; }
    public DateTime? CompletionDate { get; set; }
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public IReadOnlyList<RepairDetailDto> Details { get; set; } = [];
}

public class CreateRepairOrderDto
{
    public long InstrumentId { get; set; }
    public long TechnicianId { get; set; }
    public string? Notes { get; set; }
}

public class UpdateRepairOrderDto
{
    public long TechnicianId { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime? StartDate { get; set; }
    public DateTime? CompletionDate { get; set; }
    public string? Notes { get; set; }
}

public class CompleteRepairDto
{
    public DateTime? CompletionDate { get; set; }
    public string? Notes { get; set; }
}

public class RepairDetailDto
{
    public long RepairDetailId { get; set; }
    public long RepairOrderId { get; set; }
    public string? RepairType { get; set; }
    public string Description { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class CreateRepairDetailDto
{
    public long RepairOrderId { get; set; }
    public string? RepairType { get; set; }
    public string Description { get; set; } = string.Empty;
    public string? Notes { get; set; }
}

public class UpdateRepairDetailDto
{
    public string? RepairType { get; set; }
    public string Description { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string? Notes { get; set; }
}

public class RepairPartDto
{
    public long RepairPartId { get; set; }
    public long RepairDetailId { get; set; }
    public long RepairOrderId { get; set; }
    public long InstrumentId { get; set; }
    public long? SparePartId { get; set; }
    public string PartName { get; set; } = string.Empty;
    public decimal Quantity { get; set; }
    public decimal UnitCost { get; set; }
    public decimal TotalCost { get; set; }
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public class CreateRepairPartDto
{
    public long RepairDetailId { get; set; }
    public long? SparePartId { get; set; }
    public string PartName { get; set; } = string.Empty;
    public decimal Quantity { get; set; }
    public decimal UnitCost { get; set; }
    public string? Notes { get; set; }
}

public class UpdateRepairPartDto
{
    public long? SparePartId { get; set; }
    public string PartName { get; set; } = string.Empty;
    public decimal Quantity { get; set; }
    public decimal UnitCost { get; set; }
    public string? Notes { get; set; }
}

public class RepairCostSummaryDto
{
    public long? RepairOrderId { get; set; }
    public long InstrumentId { get; set; }
    public decimal PurchasePrice { get; set; }
    public decimal? RepairOrderPartsCost { get; set; }
    public decimal TotalRepairPartsCost { get; set; }
    public decimal CurrentCostPrice { get; set; }
}

public static class RepairMappings
{
    public static RepairOrderDto ToOrderDto(
        RepairOrder order,
        IEnumerable<RepairDetail>? details = null,
        long? sourceOutboundOrderId = null,
        string? sourceOutboundOrderCode = null,
        string? sourceHandoverCode = null,
        string? latestRepairType = null)
    {
        var orderedDetails = (details ?? [])
            .OrderBy(detail => detail.RepairDetailId)
            .Select(ToDetailDto)
            .ToList();
        var latestDetail = orderedDetails.LastOrDefault();
        if (latestDetail != null)
        {
            if (order.Status == "PENDING_REVIEW" && latestDetail.Status == "PENDING")
            {
                latestDetail.Status = "PENDING_REVIEW";
            }
            else if (
                (order.Status == "UNREPAIRABLE"
                    || (order.Status == "CANCELLED"
                        && order.Notes?.Contains("Owner đã duyệt", StringComparison.OrdinalIgnoreCase) == true
                        && order.Notes?.Contains("không thể sửa chữa", StringComparison.OrdinalIgnoreCase) == true))
                && latestDetail.Status is "PENDING" or "PENDING_REVIEW")
            {
                latestDetail.Status = "COMPLETED";
            }
        }

        var isUnassigned = order.IsUnassigned();
        return new RepairOrderDto
        {
            RepairOrderId = order.RepairOrderId,
            RepairAssignmentId = order.AssignmentItem?.RepairAssignmentId,
            Deadline = order.AssignmentItem?.Assignment?.Deadline is DateTime deadline ? DateTime.SpecifyKind(deadline, DateTimeKind.Utc) : null,
            OverdueReason = order.AssignmentItem?.Assignment?.OverdueReason,
            IsUnassigned = isUnassigned,
            OverdueRequestedAt = order.AssignmentItem?.Assignment?.OverdueRequestedAt is DateTime requested ? DateTime.SpecifyKind(requested, DateTimeKind.Utc) : null,
            SourceOutboundOrderId = sourceOutboundOrderId,
            SourceOutboundOrderCode = sourceOutboundOrderCode,
            SourceHandoverCode = sourceHandoverCode,
            LatestRepairType = latestDetail?.RepairType ?? latestRepairType,
            InstrumentId = order.InstrumentId,
            InventoryNumber = order.Instrument?.InventoryNumber ?? string.Empty,
            SerialNumber = order.Instrument?.SerialNumber,
            ModelName = order.Instrument?.Model?.ModelName,
            MakerName = order.Instrument?.Model?.Brand?.BrandName,
            InstrumentCondition = order.Instrument?.Condition,
            LocationCode = order.Instrument?.Location?.LocationCode,
            LocationName = order.Instrument?.Location?.LocationName,
            LocationZone = order.Instrument?.Location?.Zone,
            LocationAisle = order.Instrument?.Location?.Aisle,
            LocationRack = order.Instrument?.Location?.Rack,
            TechnicianId = order.TechnicianId,
            TechnicianName = isUnassigned ? string.Empty : order.Technician?.FullName ?? string.Empty,
            TechnicianUsername = isUnassigned ? string.Empty : order.Technician?.Username ?? string.Empty,
            Status = order.Status == "CANCELLED"
                && (order.Notes?.Contains("Owner đã duyệt", StringComparison.OrdinalIgnoreCase) == true)
                && (order.Notes?.Contains("không thể sửa chữa", StringComparison.OrdinalIgnoreCase) == true)
                    ? "UNREPAIRABLE"
                    : order.Status,
            IsMaterialsIssued = order.IsMaterialsIssued,
            MaterialsIssuedAt = order.MaterialsIssuedAt,
            StartDate = order.StartDate,
            CompletionDate = order.CompletionDate,
            Notes = order.Notes,
            CreatedAt = order.CreatedAt,
            UpdatedAt = order.UpdatedAt,
            Details = orderedDetails
        };
    }

    public static RepairDetailDto ToDetailDto(RepairDetail detail)
    {
        return new RepairDetailDto
        {
            RepairDetailId = detail.RepairDetailId,
            RepairOrderId = detail.RepairOrderId,
            RepairType = detail.RepairType,
            Description = detail.Description,
            Status = detail.Status,
            Notes = detail.Notes,
            CreatedAt = detail.CreatedAt,
            UpdatedAt = detail.UpdatedAt
        };
    }

    public static RepairPartDto ToPartDto(RepairPart part)
    {
        return new RepairPartDto
        {
            RepairPartId = part.RepairPartId,
            RepairDetailId = part.RepairDetailId,
            RepairOrderId = part.RepairDetail?.RepairOrderId ?? 0,
            InstrumentId = part.RepairDetail?.RepairOrder?.InstrumentId ?? 0,
            SparePartId = part.SparePartId,
            PartName = part.PartName,
            Quantity = part.Quantity,
            UnitCost = part.UnitCost,
            TotalCost = part.TotalCost,
            Notes = part.Notes,
            CreatedAt = part.CreatedAt,
            UpdatedAt = part.UpdatedAt
        };
    }

    public static RepairCostSummaryDto ToCostSummaryDto(
        RepairCostCalculation calculation)
    {
        return new RepairCostSummaryDto
        {
            RepairOrderId = calculation.RepairOrderId,
            InstrumentId = calculation.InstrumentId,
            PurchasePrice = calculation.PurchasePrice,
            RepairOrderPartsCost = calculation.RepairOrderPartsCost,
            TotalRepairPartsCost = calculation.TotalRepairPartsCost,
            CurrentCostPrice = calculation.CurrentCostPrice
        };
    }
}

public static class RepairRules
{
    public static readonly IReadOnlyCollection<string> Statuses =
    [
        "PENDING",
        "NOT_FOUND",
        "INSPECTING",
        "PENDING_REVIEW",
        "REJECTED",
        "APPROVED",
        "IN_PROGRESS",
        "PENDING_QA",
        "COMPLETED",
        "UNREPAIRABLE",
        "CANCELLED"
    ];

    public static bool IsValidStatus(string? status)
    {
        return status is not null
            && Statuses.Contains(status.Trim().ToUpperInvariant());
    }

    public static bool CanTransition(string? currentStatus, string? nextStatus)
    {
        var current = currentStatus?.Trim().ToUpperInvariant();
        var next = nextStatus?.Trim().ToUpperInvariant();

        if (current == next)
        {
            return true;
        }

        return current switch
        {
            "PENDING" => next is "INSPECTING" or "CANCELLED" or "NOT_FOUND",
            "INSPECTING" => next is "PENDING_REVIEW" or "CANCELLED",
            "PENDING_REVIEW" => next is "REJECTED" or "APPROVED" or "CANCELLED" or "INSPECTING",
            "APPROVED" => next is "IN_PROGRESS" or "CANCELLED" or "PENDING_REVIEW",
            "IN_PROGRESS" => next is "PENDING_QA" or "CANCELLED",
            "PENDING_QA" => next is "COMPLETED" or "IN_PROGRESS" or "INSPECTING" or "CANCELLED",
            _ => false
        };
    }

    public static bool IsUsedInstrument(Instrument instrument)
    {
        return string.Equals(instrument.Condition?.Trim(), "USED", StringComparison.OrdinalIgnoreCase);
    }

    public static decimal CalculateRepairPartTotal(decimal quantity, decimal unitCost)
    {
        return Math.Round(quantity * unitCost, 2, MidpointRounding.AwayFromZero);
    }
}
