using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Inventory.Queries;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/outbound-orders")]
[PermissionAuthorize(PermissionCodes.InventoryRead)]
public sealed class OutboundOrdersController : ControllerBase
{
    private readonly IMediator _mediator;
    public OutboundOrdersController(IMediator mediator) => _mediator = mediator;

    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new GetOutboundOrdersQuery(), cancellationToken);
        return result.IsSuccess ? Ok(result.Data) : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPost]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    public async Task<IActionResult> Create([FromBody] CreateOutboundOrderDto dto, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new CreateOutboundOrderCommand(dto), cancellationToken);
        return result.IsSuccess ? StatusCode(201, result.Data) : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpGet("{id:long}")]
    public async Task<IActionResult> GetById(long id, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new GetOutboundOrderByIdQuery(id), cancellationToken);
        return result.IsSuccess ? Ok(result.Data) : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPut("{id:long}")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    public async Task<IActionResult> Update(long id, [FromBody] UpdateOutboundOrderDto dto, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new UpdateOutboundOrderCommand(id, dto), cancellationToken);
        return result.IsSuccess ? Ok(result.Data) : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpPost("{id:long}/swap")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    public async Task<IActionResult> Swap(long id, [FromBody] SwapOutboundOrderItemDto dto, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new SwapOutboundOrderItemCommand(id, dto), cancellationToken);
        return result.IsSuccess ? Ok(result.Data) : StatusCode(result.StatusCode, Error(result.Error));
    }

    [HttpDelete("{id:long}")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    public async Task<IActionResult> Delete(long id, CancellationToken cancellationToken)
    {
        var result = await _mediator.Send(new DeleteOutboundOrderCommand(id), cancellationToken);
        return result.IsSuccess ? NoContent() : StatusCode(result.StatusCode, Error(result.Error));
    }

    private static object Error(string? message) => new { error = new { code = "OUTBOUND_ORDER_ERROR", message } };
}
