using MediatR;
using PianoBeauty.Application.Features.WarehouseTransferTasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/warehouse-transfer-tasks")]
[Authorize]
public sealed class WarehouseTransferTasksController(ISender sender) : ControllerBase
{
    private TransferCaller GetCaller()
    {
        var isOwner = User.IsInRole("BUSINESS_OWNER") || User.IsInRole("OWNER") || User.IsInRole("ADMIN");
        var canArrange = isOwner || User.IsInRole("MANAGER") || User.IsInRole("WAREHOUSE_MANAGER");
        return new TransferCaller(isOwner, canArrange, User.Identity?.Name);
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken = default)
    {
        var query = new GetWarehouseTransfersQuery(GetCaller());
        var result = await sender.Send(query, cancellationToken);
        return result.ToStatusResult();
    }

    [HttpGet("arrangement/options")]
    public async Task<IActionResult> ArrangementOptions(CancellationToken cancellationToken)
    {
        var query = new GetArrangementOptionsQuery(GetCaller());
        var result = await sender.Send(query, cancellationToken);
        return result.ToStatusResult();
    }

    [HttpPost("arrangement")]
    public async Task<IActionResult> AssignArrangement(ArrangementAssignment input, CancellationToken cancellationToken)
    {
        var command = new AssignWarehouseArrangementCommand(input, GetCaller());
        var result = await sender.Send(command, cancellationToken);
        return result.ToStatusResult();
    }

    [HttpPost]
    public async Task<IActionResult> Assign(Assignment input, CancellationToken cancellationToken)
    {
        var command = new AssignWarehouseTransferCommand(input, GetCaller());
        var result = await sender.Send(command, cancellationToken);
        return result.ToStatusResult();
    }

    [HttpPost("{taskId}/complete")]
    public async Task<IActionResult> Complete(string taskId, Completion input, CancellationToken cancellationToken)
    {
        var command = new CompleteWarehouseTransferCommand(taskId, input, GetCaller());
        var result = await sender.Send(command, cancellationToken);
        return result.ToStatusResult();
    }

    [HttpPost("{taskId}/cancel")]
    public async Task<IActionResult> Cancel(string taskId, CancellationToken cancellationToken)
    {
        var command = new CancelWarehouseTransferCommand(taskId, GetCaller());
        var result = await sender.Send(command, cancellationToken);
        return result.ToStatusResult();
    }
}
