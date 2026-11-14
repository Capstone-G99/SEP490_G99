using System;
using System.Collections.Generic;
using System.Linq;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving.PlacementTasks;

/// <summary>
/// Shared mapping and access helpers for the UC-58A warehouse-placement tasks.
/// Centralises the role rules so the create command, the lifecycle commands and
/// the read queries all agree on who may do what.
/// </summary>
public static class WarehousePlacementTaskMapping
{
    /// <summary>Role codes that may create placement tasks and view every task.</summary>
    public static readonly string[] ManagerRoleCodes = ["BUSINESS_OWNER", "ADMIN"];

    /// <summary>Role codes that may be assigned to a placement task.</summary>
    public static readonly string[] AssignableRoleCodes = ["WAREHOUSE_STAFF", "STAFF"];

    /// <summary>Task lifecycle statuses.</summary>
    public const string StatusAssigned = "Assigned";
    public const string StatusInProgress = "InProgress";
    public const string StatusCompleted = "Completed";

    /// <summary>Placement item lifecycle statuses.</summary>
    public const string ItemStatusPending = "Pending";
    public const string ItemStatusCompleted = "Completed";

    /// <summary>
    /// True when the role code is one of the Business Owner family (the roles that
    /// create tasks and are allowed to see every task).
    /// </summary>
    public static bool IsManagerRole(string? roleCode) =>
        roleCode is not null && ManagerRoleCodes.Contains(roleCode.Trim().ToUpperInvariant());

    /// <summary>
    /// True when the role code may be assigned to a placement task, i.e. an active
    /// Warehouse Staff member (legacy <c>STAFF</c> stays compatible during the
    /// role migration).
    /// </summary>
    public static bool IsAssignableRole(string? roleCode) =>
        roleCode is not null && AssignableRoleCodes.Contains(roleCode.Trim().ToUpperInvariant());

    /// <summary>
    /// Maps a placement task entity to its summary DTO. The item counters are
    /// derived from the loaded items so the grid can show "đàn hoàn thành / tổng số"
    /// without an extra round trip.
    /// </summary>
    public static WarehousePlacementTaskSummaryDto ToSummaryDto(WarehousePlacementTask task) => new()
    {
        PlacementTaskId = task.WarehousePlacementTaskId,
        TaskCode = task.TaskCode,
        ReceivingRecordId = task.ReceivingRecordId,
        ReceivingCode = task.ReceivingRecord?.ReceivingCode,
        AssignedToUserId = task.AssignedToUserId,
        AssignedToName = task.AssignedToUser?.FullName,
        AssignedToUsername = task.AssignedToUser?.Username,
        CreatedByUserId = task.CreatedByUserId,
        CreatedByName = task.CreatedBy?.FullName,
        Status = task.Status,
        Notes = task.Notes,
        TotalItemCount = task.Items.Count,
        CompletedItemCount = task.Items.Count(i => i.Status == ItemStatusCompleted),
        StartedAt = task.StartedAt,
        CompletedAt = task.CompletedAt,
        CreatedAt = task.CreatedAt,
        UpdatedAt = task.UpdatedAt
    };

    /// <summary>
    /// Maps a placement task entity to its full DTO (header plus every placement
    /// item with the instrument identity and the snapshotted target location).
    /// </summary>
    public static WarehousePlacementTaskDto ToDto(WarehousePlacementTask task)
    {
        var summary = ToSummaryDto(task);
        return new WarehousePlacementTaskDto
        {
            PlacementTaskId = summary.PlacementTaskId,
            TaskCode = summary.TaskCode,
            ReceivingRecordId = summary.ReceivingRecordId,
            ReceivingCode = summary.ReceivingCode,
            AssignedToUserId = summary.AssignedToUserId,
            AssignedToName = summary.AssignedToName,
            AssignedToUsername = summary.AssignedToUsername,
            CreatedByUserId = summary.CreatedByUserId,
            CreatedByName = summary.CreatedByName,
            Status = summary.Status,
            Notes = summary.Notes,
            TotalItemCount = summary.TotalItemCount,
            CompletedItemCount = summary.CompletedItemCount,
            StartedAt = summary.StartedAt,
            CompletedAt = summary.CompletedAt,
            CreatedAt = summary.CreatedAt,
            UpdatedAt = summary.UpdatedAt,
            Items = task.Items
                .OrderBy(i => i.WarehousePlacementTaskItemId)
                .Select(i => new WarehousePlacementTaskItemDto
                {
                    PlacementTaskItemId = i.WarehousePlacementTaskItemId,
                    ReceivingInstrumentId = i.ReceivingInstrumentId,
                    SerialNumber = i.ReceivingInstrument?.SerialNumber,
                    BrandName = i.ReceivingInstrument?.Model?.Brand?.BrandName,
                    ModelName = i.ReceivingInstrument?.Model?.ModelName,
                    InstrumentTypeName = i.ReceivingInstrument?.InstrumentType?.TypeName,
                    TargetLocationId = i.TargetLocationId,
                    TargetLocationCode = i.TargetLocation?.LocationCode,
                    TargetLocationName = i.TargetLocation?.LocationName,
                    Status = i.Status,
                    CompletedByUserId = i.CompletedByUserId,
                    CompletedByName = i.CompletedByUser?.FullName,
                    CompletedAt = i.CompletedAt,
                    Note = i.Note
                })
                .ToList()
        };
    }
}
