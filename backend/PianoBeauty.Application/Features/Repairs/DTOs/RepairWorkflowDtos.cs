namespace PianoBeauty.Application.Features.Repairs.DTOs;

public sealed record RepairableReportPartDto(long SparePartId, int Quantity);

public sealed record RepairableReportDto(
    string Description,
    string? Notes,
    List<RepairableReportPartDto> Items);

public sealed record RepairAssignmentDto(
    List<long> InstrumentIds,
    long TechnicianId,
    DateTimeOffset Deadline,
    string? Notes);

public sealed record RepairOverdueRequestDto(string Reason);

public sealed record ResolveRepairOverdueDto(
    string Action,
    DateTimeOffset? Deadline,
    long? TechnicianId);

public sealed record RepairInstrumentSnapshotDto(
    long InstrumentId,
    string SerialNumber,
    string? ModelName,
    string? MakerName,
    string? Condition,
    string? Status,
    string? Location);

public sealed record RepairHistoryEventDto(
    string Id,
    DateTime? At,
    string Action,
    string? Actor,
    string? Reference,
    string? Note,
    string? FromLocation = null,
    string? ToLocation = null,
    string? InstrumentLabel = null);

public sealed record RepairRelatedOrderDto(
    long OutboundOrderId,
    string OrderCode,
    string Status,
    string? HandoverCode,
    string? CreatedBy,
    string? AssignedStaff);

public sealed record RepairHistoryDto(
    long RepairOrderId,
    string Status,
    RepairInstrumentSnapshotDto Instrument,
    List<RepairHistoryEventDto> Events,
    List<RepairRelatedOrderDto> RelatedOrders,
    string? Notes);

public sealed record RepairAssignmentHistoryDto(
    long RepairAssignmentId,
    int InstrumentCount,
    List<RepairHistoryEventDto> Events,
    List<RepairRelatedOrderDto> RelatedOrders);

public sealed record RepairStatusUpdateDto(string Status, DateTime UpdatedAt);

public sealed record RepairAssignmentCreatedDto(
    long RepairAssignmentId,
    DateTime Deadline,
    IReadOnlyList<long> RepairOrderIds);

public sealed record RepairOverdueRequestedDto(DateTime? OverdueRequestedAt);

public sealed record RepairOverdueResolutionDto(
    long RepairAssignmentId,
    DateTime Deadline,
    bool IsUnassigned);
