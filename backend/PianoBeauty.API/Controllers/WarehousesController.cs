using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Warehouses.Commands;
using PianoBeauty.Application.Features.Warehouses.DTOs;
using PianoBeauty.Application.Features.Warehouses.Queries;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/warehouses")]
public class WarehousesController : ControllerBase
{
    private readonly IMediator _mediator;

    public WarehousesController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<WarehouseDto>), 200)]
    public async Task<IActionResult> GetAll([FromQuery] string? status = null)
    {
        var result = await _mediator.Send(new GetAllWarehousesQuery(status));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "WAREHOUSE_ERROR", message = result.Error } });
    }

    [HttpGet("{id}")]
    [ProducesResponseType(typeof(WarehouseDetailDto), 200)]
    public async Task<IActionResult> GetById(long id)
    {
        var result = await _mediator.Send(new GetWarehouseByIdQuery(id));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "WAREHOUSE_ERROR", message = result.Error } });
    }

    [HttpPost]
    [ProducesResponseType(typeof(WarehouseDto), 201)]
    public async Task<IActionResult> Create([FromBody] CreateWarehouseDto dto)
    {
        var result = await _mediator.Send(new CreateWarehouseCommand(dto));
        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "WAREHOUSE_ERROR", message = result.Error } });
    }

    [HttpPut("{id}")]
    [ProducesResponseType(typeof(WarehouseDto), 200)]
    public async Task<IActionResult> Update(long id, [FromBody] UpdateWarehouseDto dto)
    {
        var result = await _mediator.Send(new UpdateWarehouseCommand(id, dto));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "WAREHOUSE_ERROR", message = result.Error } });
    }

    [HttpDelete("{id}")]
    [ProducesResponseType(204)]
    public async Task<IActionResult> Delete(long id)
    {
        var result = await _mediator.Send(new DeleteWarehouseCommand(id));
        return result.IsSuccess
            ? NoContent()
            : StatusCode(result.StatusCode, new { error = new { code = "WAREHOUSE_ERROR", message = result.Error } });
    }
}
