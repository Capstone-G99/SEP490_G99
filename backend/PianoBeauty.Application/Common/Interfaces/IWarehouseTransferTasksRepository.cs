using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.WarehouseTransferTasks;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IWarehouseTransferTasksRepository
{
    Task<OperationOutcome> GetAllAsync(TransferCaller caller, CancellationToken ct);
    Task<OperationOutcome> ArrangementOptionsAsync(TransferCaller caller, CancellationToken ct);
    Task<OperationOutcome> AssignArrangementAsync(ArrangementAssignment input, TransferCaller caller, CancellationToken ct);
    Task<OperationOutcome> AssignAsync(Assignment input, TransferCaller caller, CancellationToken ct);
    Task<OperationOutcome> CompleteAsync(
        string taskId,
        Completion input,
        TransferCaller caller,
        CancellationToken ct);
    Task<OperationOutcome> CancelAsync(string taskId, TransferCaller caller, CancellationToken ct);
}
