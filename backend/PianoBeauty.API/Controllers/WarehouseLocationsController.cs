using MediatR;
using PianoBeauty.Application.Features.WarehouseLocations;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Features.WarehouseLocations.Commands;
using PianoBeauty.Application.Features.WarehouseLocations.DTOs;
using PianoBeauty.Application.Features.WarehouseLocations.Queries;
using PianoBeauty.Application.Common.Security;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/warehouse-locations")]
[PermissionAuthorize(PermissionCodes.MasterDataRead)]
public sealed class WarehouseLocationsController(ISender sender) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<WarehouseLocationDto>), 200)]
    public async Task<IActionResult> GetAll(
        [FromQuery] string? locationType = null,
        [FromQuery] bool? isActive = true)
    {
        var result = await sender.Send(new GetAllWarehouseLocationsQuery(locationType, isActive));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "LOCATION_ERROR",
                    message = result.Error
                }
            });
    }

    [HttpGet("{id}")]
    [ProducesResponseType(typeof(WarehouseLocationDetailDto), 200)]
    public async Task<IActionResult> GetById(long id)
    {
        var result = await sender.Send(new GetWarehouseLocationByIdQuery(id));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "LOCATION_ERROR",
                    message = result.Error
                }
            });
    }

    /// <summary>
    /// Lấy danh sách vị trí trong kho, kèm số lượng Instrument đang cất.
    /// Sort tăng dần theo số lượng (ít nhất trước). Dùng cho dropdown nhập hàng.
    /// </summary>

    [HttpGet("options")]
    [ProducesResponseType(typeof(IReadOnlyList<WarehouseLocationOptionDto>), 200)]
    public async Task<IActionResult> GetOptions(
        [FromQuery] string? locationType = null,
        [FromQuery] long? warehouseId = null,
        [FromQuery] bool emptyOnly = false)
    {
        var result = await sender.Send(new GetWarehouseLocationOptionsQuery(locationType, warehouseId, emptyOnly));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "LOCATION_ERROR",
                    message = result.Error
                }
            });
    }

    [HttpPost]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(typeof(WarehouseLocationDto), 201)]
    public async Task<IActionResult> Create([FromBody] CreateWarehouseLocationDto dto)
    {
        var result = await sender.Send(new CreateWarehouseLocationCommand(dto));
        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "LOCATION_ERROR",
                    message = result.Error
                }
            });
    }

    [HttpPut("{id}")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(typeof(WarehouseLocationDto), 200)]
    public async Task<IActionResult> Update(long id, [FromBody] UpdateWarehouseLocationDto dto)
    {
        var result = await sender.Send(new UpdateWarehouseLocationCommand(id, dto));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "LOCATION_ERROR",
                    message = result.Error
                }
            });
    }

    [HttpPut("{id:long}/labels")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    public async Task<IActionResult> UpdateLabels(
        long id,
        UpdateWarehouseLocationLabelsDto dto,
        CancellationToken cancellationToken)
    {
        var command = new UpdateLocationLabelsCommand(id, dto);
        var result = await sender.Send(command, cancellationToken);
        return result.ToActionResult();
    }

    [HttpDelete("{id}")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(204)]
    public async Task<IActionResult> Delete(long id)
    {
        var result = await sender.Send(new DeleteWarehouseLocationCommand(id));
        return result.IsSuccess
            ? NoContent()
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "LOCATION_ERROR",
                    message = result.Error
                }
            });
    }

    [HttpPost("deactivate")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    public async Task<IActionResult> Deactivate(
        [FromBody] DeactivateLocationsRequest request,
        CancellationToken cancellationToken)
    {
        var command = new DeactivateLocationsCommand(request);
        var result = await sender.Send(command, cancellationToken);
        return result.ToActionResult();
    }

    [HttpDelete("test-data/inventory")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    public async Task<IActionResult> ClearInventoryTestData()
    {
        var command = new ClearInventoryTestDataCommand();
        var result = await sender.Send(command, CancellationToken.None);
        return result.ToActionResult();
    }
}
