using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.SpareParts.Commands;
using PianoBeauty.Application.Features.SpareParts.DTOs;
using PianoBeauty.Application.Features.SpareParts.Queries;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/spare-parts")]
[PermissionAuthorize(PermissionCodes.MasterDataRead)]
public sealed class SparePartsController : ControllerBase
{
    private readonly IMediator _mediator;

    public SparePartsController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<SparePartDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll(
        [FromQuery] string? search = null,
        [FromQuery] string? category = null)
    {
        var result = await _mediator.Send(new GetSparePartsQuery(search, category));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "SPARE_PART_ERROR", message = result.Error } });
    }

    [HttpGet("{id:long}")]
    [ProducesResponseType(typeof(SparePartDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetById(long id)
    {
        var result = await _mediator.Send(new GetSparePartByIdQuery(id));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "SPARE_PART_ERROR", message = result.Error } });
    }

    [HttpPost]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(typeof(SparePartDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> Create([FromBody] CreateSparePartDto dto)
    {
        var result = await _mediator.Send(new CreateSparePartCommand(dto));
        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "SPARE_PART_ERROR", message = result.Error } });
    }

    [HttpPut("{id:long}")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(typeof(SparePartDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> Update(long id, [FromBody] UpdateSparePartDto dto)
    {
        var result = await _mediator.Send(new UpdateSparePartCommand(id, dto));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "SPARE_PART_ERROR", message = result.Error } });
    }

    [HttpDelete("{id:long}")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(long id)
    {
        var result = await _mediator.Send(new DeleteSparePartCommand(id));
        return result.IsSuccess
            ? NoContent()
            : StatusCode(result.StatusCode, new { error = new { code = "SPARE_PART_ERROR", message = result.Error } });
    }
}
