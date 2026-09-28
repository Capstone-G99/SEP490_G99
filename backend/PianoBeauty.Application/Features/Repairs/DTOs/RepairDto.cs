using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Repairs.DTOs;

public class RepairOrderDto
{
    public long RepairOrderId { get; set; }
    public long InstrumentId { get; set; }
    public string InventoryNumber { get; set; } = string.Empty;
    public long TechnicianId { get; set; }
    public string TechnicianUsername { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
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

public static class RepairMappings
{
    public static RepairOrderDto ToOrderDto(
        RepairOrder order,
        IEnumerable<RepairDetail>? details = null)
    {
        return new RepairOrderDto
        {
            RepairOrderId = order.RepairOrderId,
            InstrumentId = order.InstrumentId,
            InventoryNumber = order.Instrument?.InventoryNumber ?? string.Empty,
            TechnicianId = order.TechnicianId,
            TechnicianUsername = order.Technician?.Username ?? string.Empty,
            Status = order.Status,
            StartDate = order.StartDate,
            CompletionDate = order.CompletionDate,
            Notes = order.Notes,
            CreatedAt = order.CreatedAt,
            UpdatedAt = order.UpdatedAt,
            Details = (details ?? [])
                .OrderBy(detail => detail.RepairDetailId)
                .Select(ToDetailDto)
                .ToList()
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
}

public static class RepairRules
{
    public static readonly IReadOnlyCollection<string> Statuses =
    [
        "PENDING",
        "IN_PROGRESS",
        "COMPLETED",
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
            "PENDING" => next is "IN_PROGRESS" or "CANCELLED",
            "IN_PROGRESS" => next is "COMPLETED" or "CANCELLED",
            _ => false
        };
    }

    public static bool IsUsedInstrument(Instrument instrument)
    {
        return string.Equals(instrument.Condition?.Trim(), "USED", StringComparison.OrdinalIgnoreCase);
    }
}
