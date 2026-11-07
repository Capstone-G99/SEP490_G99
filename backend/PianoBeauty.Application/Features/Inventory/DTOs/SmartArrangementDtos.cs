namespace PianoBeauty.Application.Features.Inventory.DTOs;

/// <summary>
/// Read-only smart warehouse arrangement proposal. The proposal never changes
/// inventory until its <see cref="PlanId"/> is submitted to the apply endpoint.
/// </summary>
public sealed class SmartArrangementPreviewDto
{
    public string PlanId { get; set; } = null!;
    public DateTime GeneratedAt { get; set; }
    public bool HasChanges { get; set; }
    public int EligibleInstrumentCount { get; set; }
    public int MoveCount { get; set; }
    public int LocationUpdateCount { get; set; }
    public IReadOnlyList<SmartArrangementZoneDto> Zones { get; set; } = [];
    public IReadOnlyList<SmartArrangementLocationUpdateDto> LocationUpdates { get; set; } = [];
    public IReadOnlyList<SmartArrangementMoveDto> Moves { get; set; } = [];
    public IReadOnlyList<string> Warnings { get; set; } = [];
}

/// <summary>Summary of one proposed New/Used area.</summary>
public sealed class SmartArrangementZoneDto
{
    public string Zone { get; set; } = null!;
    public int InstrumentCount { get; set; }
    public int AisleCount { get; set; }
}

/// <summary>Metadata change that creates a condition area and brand aisle.</summary>
public sealed class SmartArrangementLocationUpdateDto
{
    public long LocationId { get; set; }
    public string LocationCode { get; set; } = null!;
    public string? FromZone { get; set; }
    public string? FromAisle { get; set; }
    public string? FromDescription { get; set; }
    public string ToZone { get; set; } = null!;
    public string ToAisle { get; set; } = null!;
    public string ToDescription { get; set; } = null!;
    public string Reason { get; set; } = null!;
}

/// <summary>One proposed move from a high numbered cell into an earlier gap.</summary>
public sealed class SmartArrangementMoveDto
{
    public long InstrumentId { get; set; }
    public string InventoryNumber { get; set; } = null!;
    public string InstrumentName { get; set; } = null!;
    public string ConditionGroup { get; set; } = null!;
    public string BrandName { get; set; } = null!;
    public long FromLocationId { get; set; }
    public string FromLocationCode { get; set; } = null!;
    public long ToLocationId { get; set; }
    public string ToLocationCode { get; set; } = null!;
    public string Aisle { get; set; } = null!;
    public string Reason { get; set; } = null!;
}

/// <summary>Request to apply the exact state-bound plan returned by preview.</summary>
public sealed class ApplySmartArrangementDto
{
    public string PlanId { get; set; } = null!;
}

/// <summary>Summary returned after an arrangement plan is committed.</summary>
public sealed class ApplySmartArrangementResultDto
{
    public string PlanId { get; set; } = null!;
    public DateTime AppliedAt { get; set; }
    public int MovedInstrumentCount { get; set; }
    public int UpdatedLocationCount { get; set; }
}
