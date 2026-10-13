using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.WarehouseLocations.Commands;
using PianoBeauty.Application.Features.WarehouseLocations.DTOs;
using PianoBeauty.Application.Features.WarehouseLocations.Queries;
using PianoBeauty.Application.Common.Security;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/warehouse-locations")]
[PermissionAuthorize(PermissionCodes.MasterDataRead)]
public class WarehouseLocationsController : ControllerBase
{
    private readonly IMediator _mediator;

    public WarehouseLocationsController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<WarehouseLocationDto>), 200)]
    public async Task<IActionResult> GetAll(
        [FromQuery] long? warehouseId = null,
        [FromQuery] bool? isActive = null)
    {
        var result = await _mediator.Send(new GetAllWarehouseLocationsQuery(warehouseId, isActive));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "LOCATION_ERROR", message = result.Error } });
    }

    [HttpGet("{id}")]
    [ProducesResponseType(typeof(WarehouseLocationDetailDto), 200)]
    public async Task<IActionResult> GetById(long id)
    {
        var result = await _mediator.Send(new GetWarehouseLocationByIdQuery(id));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "LOCATION_ERROR", message = result.Error } });
    }

    /// <summary>
    /// Lấy danh sách vị trí trong kho, kèm số lượng Instrument đang cất.
    /// Sort tăng dần theo số lượng (ít nhất trước). Dùng cho dropdown nhập hàng.
    /// </summary>
    [HttpGet("options")]
    [ProducesResponseType(typeof(IReadOnlyList<WarehouseLocationOptionDto>), 200)]
    public async Task<IActionResult> GetOptions([FromQuery] long warehouseId, [FromQuery] long? modelId = null, [FromQuery] long? sparePartId = null)
    {
        var result = await _mediator.Send(new GetWarehouseLocationOptionsQuery(warehouseId, modelId, sparePartId));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "LOCATION_ERROR", message = result.Error } });
    }

    [HttpPost]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(typeof(WarehouseLocationDto), 201)]
    public async Task<IActionResult> Create([FromBody] CreateWarehouseLocationDto dto)
    {
        var result = await _mediator.Send(new CreateWarehouseLocationCommand(dto));
        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "LOCATION_ERROR", message = result.Error } });
    }

    [HttpPut("{id}")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(typeof(WarehouseLocationDto), 200)]
    public async Task<IActionResult> Update(long id, [FromBody] UpdateWarehouseLocationDto dto)
    {
        var result = await _mediator.Send(new UpdateWarehouseLocationCommand(id, dto));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "LOCATION_ERROR", message = result.Error } });
    }

    [HttpDelete("{id}")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(204)]
    public async Task<IActionResult> Delete(long id)
    {
        var result = await _mediator.Send(new DeleteWarehouseLocationCommand(id));
        return result.IsSuccess
            ? NoContent()
            : StatusCode(result.StatusCode, new { error = new { code = "LOCATION_ERROR", message = result.Error } });
    }
}
