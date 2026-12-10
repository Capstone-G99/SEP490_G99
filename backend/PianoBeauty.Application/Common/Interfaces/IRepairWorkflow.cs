using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.DTOs;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IRepairWorkflow
{
    Task<Result<RepairAssignmentCreatedDto>> CreateAssignmentAsync(
        RepairAssignmentDto assignment,
        CancellationToken cancellationToken);

    Task<Result<RepairOverdueRequestedDto>> RequestOverdueAsync(
        long repairAssignmentId,
        RepairOverdueRequestDto request,
        CancellationToken cancellationToken);

    Task<Result<RepairOverdueResolutionDto>> ResolveOverdueAsync(
        long repairAssignmentId,
        ResolveRepairOverdueDto resolution,
        CancellationToken cancellationToken);
}
