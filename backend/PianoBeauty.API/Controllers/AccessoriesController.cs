using MediatR;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Application.Features.Receiving.Queries;
using PianoBeauty.Application.Features.Receiving.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/accessories")]
[PermissionAuthorize(PermissionCodes.InventoryRead)]
public class AccessoriesController(ISender sender) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] string? search = null,
        [FromQuery] string? category = null,
        [FromQuery] long? locationId = null)
    {
        return Ok(await sender.Send(new ListAccessoriesQuery(search, category, locationId)));
    }

    [HttpGet("{id:long}")]
    public async Task<IActionResult> GetById(long id)
    {
        var item = await sender.Send(new GetAccessoryQuery(id));
        return item == null ? NotFound(new
        {
            message = "Không tìm thấy phụ kiện"
        }) : Ok(item);
    }

    [HttpPost]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    public async Task<IActionResult> Create([FromBody] CreateAccessoryDto dto)
    {
        var result = await sender.Send(new CreateAccessoryCommand(dto));
        return result.IsSuccess
            ? CreatedAtAction(
                nameof(GetById),
                new
            {
                id = result.Data!.AccessoryId
            },
                result.Data)
            : BadRequest(new
            {
                message = result.Error
            });
    }

    [HttpPut("{id:long}")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    public async Task<IActionResult> Update(long id, [FromBody] UpdateAccessoryDto dto)
    {
        var item = await sender.Send(new UpdateAccessoryCommand(id, dto));
        return item == null ? NotFound(new
        {
            message = "Không tìm thấy phụ kiện"
        }) : Ok(item);
    }

    [HttpDelete("{id:long}")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    public async Task<IActionResult> Delete(long id)
    {
        return await sender.Send(new DeleteAccessoryCommand(id))
            ? NoContent() : NotFound(new
            {
                message = "Không tìm thấy phụ kiện"
            });
    }
}
