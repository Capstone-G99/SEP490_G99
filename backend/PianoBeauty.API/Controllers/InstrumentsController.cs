using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Instruments.Commands;
using PianoBeauty.Application.Features.Instruments.DTOs;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Inventory.Queries;
using PianoBeauty.Application.Features.Instruments.Queries;
using PianoBeauty.Application.Common.Security;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/instruments")]
[PermissionAuthorize(PermissionCodes.InventoryRead)]
public class InstrumentsController : ControllerBase
{
    private readonly IMediator _mediator;

    public InstrumentsController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<InstrumentDto>), 200)]
    public async Task<IActionResult> GetAll(
        [FromQuery] long? typeId = null,
        [FromQuery] long? brandId = null,
        [FromQuery] long? modelId = null,
        [FromQuery] string? status = null,
        [FromQuery] string? condition = null,
        [FromQuery] long? locationId = null,
        [FromQuery] string? locationZone = null,
        [FromQuery] string? locationAisle = null,
        [FromQuery] string? search = null,
        [FromQuery] string? age = null,
        [FromQuery] string? sortBy = null,
        [FromQuery] string? sortOrder = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20)
    {
        var result = await _mediator.Send(new GetAllInstrumentsQuery(
            typeId,
                brandId,
                modelId,
                status,
                condition,
                locationId,
                locationZone,
                locationAisle,
                search,
                age,
                sortBy,
                sortOrder,
                page,
                pageSize));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "INSTRUMENT_ERROR",
                    message = result.Error
                }
            });
    }

    [HttpGet("summary")]
    [ProducesResponseType(typeof(InstrumentStatsDto), 200)]
    public async Task<IActionResult> GetSummary(
        [FromQuery] long? typeId = null,
        [FromQuery] long? brandId = null,
        [FromQuery] long? modelId = null,
        [FromQuery] long? locationId = null,
        [FromQuery] string? search = null)
    {
        var result = await _mediator.Send(new GetInstrumentSummaryQuery(
            typeId, brandId, modelId, locationId, search));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "INSTRUMENT_ERROR",
                    message = result.Error
                }
            });
    }

    [HttpGet("age-options")]
    [ProducesResponseType(typeof(IReadOnlyList<InstrumentAgeOptionDto>), 200)]
    public async Task<IActionResult> GetAgeOptions()
    {
        var result = await _mediator.Send(new GetInstrumentAgeOptionsQuery());
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "INSTRUMENT_AGE_OPTIONS_ERROR",
                    message = result.Error
                }
            });
    }

    [HttpGet("{id}")]
    [ProducesResponseType(typeof(InstrumentDetailDto), 200)]
    public async Task<IActionResult> GetById(long id)
    {
        var result = await _mediator.Send(new GetInstrumentByIdQuery(id));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "INSTRUMENT_ERROR",
                    message = result.Error
                }
            });
    }

    /// <summary>
    /// UC-06 / specs/api-contracts.md §3.5 — chronological movement timeline of
    /// one instrument, oldest first. Empty list when nothing has moved yet.
    /// </summary>
    [HttpGet("{id}/history")]
    [ProducesResponseType(typeof(IReadOnlyList<InstrumentHistoryEntryDto>), 200)]
    [ProducesResponseType(400)]
    [ProducesResponseType(404)]
    public async Task<IActionResult> GetHistory(long id)
    {
        var result = await _mediator.Send(new GetInstrumentHistoryQuery(id));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "INSTRUMENT_ERROR",
                    message = result.Error
                }
            });
    }

    [HttpPost]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(InstrumentDto), 201)]
    public async Task<IActionResult> Create([FromBody] CreateInstrumentDto dto)
    {
        var result = await _mediator.Send(new CreateInstrumentCommand(dto));
        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "INSTRUMENT_ERROR",
                    message = result.Error
                }
            });
    }

    [HttpPut("{id}")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(InstrumentDto), 200)]
    public async Task<IActionResult> Update(long id, [FromBody] UpdateInstrumentDto dto)
    {
        var result = await _mediator.Send(new UpdateInstrumentCommand(id, dto));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "INSTRUMENT_ERROR",
                    message = result.Error
                }
            });
    }

    [HttpPatch("{id}/status")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(InstrumentDto), 200)]
    public async Task<IActionResult> UpdateStatus(long id, [FromBody] UpdateInstrumentStatusDto dto)
    {
        var result = await _mediator.Send(new UpdateInstrumentStatusCommand(id, dto));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "INSTRUMENT_ERROR",
                    message = result.Error
                }
            });
    }

    [HttpPatch("{id}/notes")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(InstrumentDto), 200)]
    public async Task<IActionResult> UpdateNotes(long id, [FromBody] UpdateInstrumentNotesDto dto)
    {
        var result = await _mediator.Send(new UpdateInstrumentNotesCommand(id, dto));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "INSTRUMENT_ERROR",
                    message = result.Error
                }
            });
    }

    [HttpDelete("{id}")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(204)]
    public async Task<IActionResult> Delete(long id)
    {
        var result = await _mediator.Send(new DeleteInstrumentCommand(id));
        return result.IsSuccess
            ? NoContent()
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "INSTRUMENT_ERROR",
                    message = result.Error
                }
            });
    }
}
