using PianoBeauty.Application.Features.Repairs.DTOs;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IRepairHistoryRepository
{
    Task<RepairHistoryDto?> GetByRepairOrderIdAsync(
        long repairOrderId,
        CancellationToken cancellationToken = default);

    Task<RepairAssignmentHistoryDto?> GetByAssignmentIdAsync(
        long repairAssignmentId,
        CancellationToken cancellationToken = default);
}
