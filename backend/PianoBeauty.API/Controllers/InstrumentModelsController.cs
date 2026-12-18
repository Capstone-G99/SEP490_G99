using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.InstrumentModels.Commands;
using PianoBeauty.Application.Features.InstrumentModels.DTOs;
using PianoBeauty.Application.Features.InstrumentModels.Queries;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/instrument-models")]
[PermissionAuthorize(PermissionCodes.MasterDataRead)]
public class InstrumentModelsController : ControllerBase
{
    private readonly IMediator _mediator;

    public InstrumentModelsController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<InstrumentModelDto>), 200)]
    public async Task<IActionResult> GetAll(
        [FromQuery] long? brandId = null,
        [FromQuery] long? instrumentTypeId = null,
        [FromQuery] bool? isActive = null)
    {
        var result = await _mediator.Send(new GetAllInstrumentModelsQuery(brandId, instrumentTypeId, isActive));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "MODEL_ERROR",
                    message = result.Error
                }
            });
    }

    [HttpGet("{id}")]
    [ProducesResponseType(typeof(InstrumentModelDetailDto), 200)]
    public async Task<IActionResult> GetById(long id)
    {
        var result = await _mediator.Send(new GetInstrumentModelByIdQuery(id));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "MODEL_ERROR",
                    message = result.Error
                }
            });
    }

    [HttpPost]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(typeof(InstrumentModelDto), 201)]
    public async Task<IActionResult> Create([FromBody] CreateInstrumentModelDto dto)
    {
        var result = await _mediator.Send(new CreateInstrumentModelCommand(dto));
        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "MODEL_ERROR",
                    message = result.Error
                }
            });
    }

    [HttpPut("{id}")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(typeof(InstrumentModelDto), 200)]
    public async Task<IActionResult> Update(long id, [FromBody] UpdateInstrumentModelDto dto)
    {
        var result = await _mediator.Send(new UpdateInstrumentModelCommand(id, dto));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "MODEL_ERROR",
                    message = result.Error
                }
            });
    }

    [HttpDelete("{id}")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(204)]
    public async Task<IActionResult> Delete(long id)
    {
        var result = await _mediator.Send(new DeleteInstrumentModelCommand(id));
        return result.IsSuccess
            ? NoContent()
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "MODEL_ERROR",
                    message = result.Error
                }
            });
    }
}
