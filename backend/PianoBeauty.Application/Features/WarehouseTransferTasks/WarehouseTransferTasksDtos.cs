using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.WarehouseTransferTasks;

public record ArrangementAssignment(
    Guid RequestId,
    string Mode,
    long AssignedStaffId,
    DateTimeOffset Deadline,
    List<WarehouseArrangementRequestMove> Moves);

public record Assignment(
    long InstrumentId,
    long ToLocationId,
    long AssignedStaffId,
    string? Notes,
    string? TaskId = null);

public record Completion(string? Notes);

public sealed record TransferCaller(bool IsOwner, bool CanArrange, string? DisplayName);
