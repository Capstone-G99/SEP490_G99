using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.InstrumentTypes.Commands;
using PianoBeauty.Application.Features.InstrumentTypes.DTOs;
using PianoBeauty.Application.Features.InstrumentTypes.Queries;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/instrument-types")]
public class InstrumentTypesController : ControllerBase
{
    private readonly IMediator _mediator;

    public InstrumentTypesController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<InstrumentTypeDto>), 200)]
    public async Task<IActionResult> GetAll([FromQuery] bool? isActive = null)
    {
        var result = await _mediator.Send(new GetAllInstrumentTypesQuery(isActive));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "TYPE_ERROR", message = result.Error } });
    }

    [HttpGet("{id}")]
    [ProducesResponseType(typeof(InstrumentTypeDetailDto), 200)]
    public async Task<IActionResult> GetById(long id)
    {
        var result = await _mediator.Send(new GetInstrumentTypeByIdQuery(id));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "TYPE_ERROR", message = result.Error } });
    }

    [HttpPost]
    [ProducesResponseType(typeof(InstrumentTypeDto), 201)]
    public async Task<IActionResult> Create([FromBody] CreateInstrumentTypeDto dto)
    {
        var result = await _mediator.Send(new CreateInstrumentTypeCommand(dto));
        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "TYPE_ERROR", message = result.Error } });
    }

    [HttpPut("{id}")]
    [ProducesResponseType(typeof(InstrumentTypeDto), 200)]
    public async Task<IActionResult> Update(long id, [FromBody] UpdateInstrumentTypeDto dto)
    {
        var result = await _mediator.Send(new UpdateInstrumentTypeCommand(id, dto));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "TYPE_ERROR", message = result.Error } });
    }

    [HttpDelete("{id}")]
    [ProducesResponseType(204)]
    public async Task<IActionResult> Delete(long id)
    {
        var result = await _mediator.Send(new DeleteInstrumentTypeCommand(id));
        return result.IsSuccess
            ? NoContent()
            : StatusCode(result.StatusCode, new { error = new { code = "TYPE_ERROR", message = result.Error } });
    }
}
