using System;

namespace PianoBeauty.Application.Features.Receiving.DTOs;

/// <summary>
/// Payload to create a warehouse-placement task for one receiving record
/// (FE6.1 / UC-58A). The client never submits the task items: the backend
/// generates them from the receiving aggregate.
/// </summary>
public class CreateWarehousePlacementTaskDto
{
    /// <summary>The Warehouse Staff member who will execute the placement.</summary>
    public long AssignedToUserId { get; set; }

    /// <summary>Optional business note attached to the task.</summary>
    public string? Notes { get; set; }
}

/// <summary>Payload to confirm one placement item of a warehouse-placement task (UC-58A).</summary>
public class CompleteWarehousePlacementTaskItemDto
{
    /// <summary>Optional note recorded together with the confirmation.</summary>
    public string? Note { get; set; }
}

/// <summary>Header view of one warehouse-placement task (UC-58A).</summary>
public class WarehousePlacementTaskSummaryDto
{
    public long PlacementTaskId { get; set; }
    public string TaskCode { get; set; } = string.Empty;
    public long ReceivingRecordId { get; set; }
    public string? ReceivingCode { get; set; }
    public long AssignedToUserId { get; set; }
    public string? AssignedToName { get; set; }
    public string? AssignedToUsername { get; set; }
    public long CreatedByUserId { get; set; }
    public string? CreatedByName { get; set; }
    public string Status { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public int TotalItemCount { get; set; }
    public int CompletedItemCount { get; set; }
    public DateTime? StartedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

/// <summary>One placement item inside a warehouse-placement task (UC-58A).</summary>
public class WarehousePlacementTaskItemDto
{
    public long PlacementTaskItemId { get; set; }
    public long ReceivingInstrumentId { get; set; }
    public string? SerialNumber { get; set; }
    public string? BrandName { get; set; }
    public string? ModelName { get; set; }
    public string? InstrumentTypeName { get; set; }
    public long TargetLocationId { get; set; }
    public string? TargetLocationCode { get; set; }
    public string? TargetLocationName { get; set; }
    public string Status { get; set; } = string.Empty;
    public long? CompletedByUserId { get; set; }
    public string? CompletedByName { get; set; }
    public DateTime? CompletedAt { get; set; }
    public string? Note { get; set; }
}

/// <summary>Full warehouse-placement task view: header plus every placement item (UC-58A).</summary>
public class WarehousePlacementTaskDto : WarehousePlacementTaskSummaryDto
{
    public IReadOnlyList<WarehousePlacementTaskItemDto> Items { get; set; } = Array.Empty<WarehousePlacementTaskItemDto>();
}
