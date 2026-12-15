using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.DTOs;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IRepairableReportWorkflow
{
    Task<Result<RepairStatusUpdateDto>> SubmitAsync(
        long repairOrderId,
        RepairableReportDto? report,
        bool restrictToCurrentTechnician,
        CancellationToken cancellationToken);
}
