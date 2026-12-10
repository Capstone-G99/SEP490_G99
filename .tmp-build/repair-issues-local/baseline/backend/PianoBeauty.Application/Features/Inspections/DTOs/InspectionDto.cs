using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Inspections.DTOs;

public class InspectionDto
{
    public long InspectionId { get; set; }
    public long InstrumentId { get; set; }
    public string InventoryNumber { get; set; } = string.Empty;
    public long InspectorId { get; set; }
    public string InspectorUsername { get; set; } = string.Empty;
    public string InspectionType { get; set; } = string.Empty;
    public string Result { get; set; } = string.Empty;
    public DateTime InspectionDate { get; set; }
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; }
    public IReadOnlyList<InspectionItemDto> Items { get; set; } = [];
}

public class CreateInspectionDto
{
    public long InstrumentId { get; set; }
    public long InspectorId { get; set; }
    public string InspectionType { get; set; } = string.Empty;
    public string Result { get; set; } = string.Empty;
    public DateTime InspectionDate { get; set; }
    public string? Notes { get; set; }
}

public class UpdateInspectionDto
{
    public long InspectorId { get; set; }
    public string InspectionType { get; set; } = string.Empty;
    public string Result { get; set; } = string.Empty;
    public DateTime InspectionDate { get; set; }
    public string? Notes { get; set; }
}

public class CompleteInspectionDto
{
    public long InstrumentId { get; set; }
    public long InspectorId { get; set; }
    public string InspectionType { get; set; } = string.Empty;
    public string Result { get; set; } = string.Empty;
    public DateTime InspectionDate { get; set; }
    public string? Notes { get; set; }
    public IReadOnlyList<CompleteInspectionItemDto> Items { get; set; } = [];
}

public class CompleteInspectionItemDto
{
    public string Criterion { get; set; } = string.Empty;
    public string Result { get; set; } = string.Empty;
    public string? Notes { get; set; }
}

public class InspectionItemDto
{
    public long InspectionItemId { get; set; }
    public long InspectionId { get; set; }
    public string Criterion { get; set; } = string.Empty;
    public string Result { get; set; } = string.Empty;
    public string? Notes { get; set; }
}

public class CreateInspectionItemDto
{
    public long InspectionId { get; set; }
    public string Criterion { get; set; } = string.Empty;
    public string Result { get; set; } = string.Empty;
    public string? Notes { get; set; }
}

public class UpdateInspectionItemDto
{
    public string Criterion { get; set; } = string.Empty;
    public string Result { get; set; } = string.Empty;
    public string? Notes { get; set; }
}

public static class InspectionMappings
{
    public static InspectionDto ToDto(Inspection inspection)
    {
        return new InspectionDto
        {
            InspectionId = inspection.InspectionId,
            InstrumentId = inspection.InstrumentId,
            InventoryNumber = inspection.Instrument?.InventoryNumber ?? string.Empty,
            InspectorId = inspection.InspectorId,
            InspectorUsername = inspection.Inspector?.Username ?? string.Empty,
            InspectionType = inspection.InspectionType,
            Result = inspection.Result,
            InspectionDate = inspection.InspectionDate,
            Notes = inspection.Notes,
            CreatedAt = inspection.CreatedAt,
            Items = inspection.Items
                .OrderBy(item => item.InspectionItemId)
                .Select(ToItemDto)
                .ToList()
        };
    }

    public static InspectionItemDto ToItemDto(InspectionItem item)
    {
        return new InspectionItemDto
        {
            InspectionItemId = item.InspectionItemId,
            InspectionId = item.InspectionId,
            Criterion = item.Criterion,
            Result = item.Result,
            Notes = item.Notes
        };
    }
}

public static class InspectionRules
{
    public static bool IsValidResult(string? result)
    {
        return result is not null
            && (result.Equals("PASSED", StringComparison.OrdinalIgnoreCase)
                || result.Equals("FAILED", StringComparison.OrdinalIgnoreCase));
    }
}
