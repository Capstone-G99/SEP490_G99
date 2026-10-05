using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.Batches.Commands;
using PianoBeauty.Application.Features.Batches.DTOs;
using PianoBeauty.Application.Features.Batches.Queries;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/batches")]
[PermissionAuthorize(PermissionCodes.MasterDataRead)]
public class BatchesController : ControllerBase
{
    private readonly IMediator _mediator;

    public BatchesController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<BatchDto>), 200)]
    public async Task<IActionResult> GetAll([FromQuery] long? supplierId = null)
    {
        var result = await _mediator.Send(new GetAllBatchesQuery(supplierId));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "BATCH_ERROR", message = result.Error } });
    }

    [HttpGet("{id}")]
    [ProducesResponseType(typeof(BatchDetailDto), 200)]
    public async Task<IActionResult> GetById(long id)
    {
        var result = await _mediator.Send(new GetBatchByIdQuery(id));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "BATCH_ERROR", message = result.Error } });
    }

    [HttpPost]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(typeof(BatchDto), 201)]
    public async Task<IActionResult> Create([FromBody] CreateBatchDto dto)
    {
        var result = await _mediator.Send(new CreateBatchCommand(dto));
        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "BATCH_ERROR", message = result.Error } });
    }

    [HttpPut("{id}")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(typeof(BatchDto), 200)]
    public async Task<IActionResult> Update(long id, [FromBody] UpdateBatchDto dto)
    {
        var result = await _mediator.Send(new UpdateBatchCommand(id, dto));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "BATCH_ERROR", message = result.Error } });
    }

    [HttpDelete("{id}")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(204)]
    public async Task<IActionResult> Delete(long id)
    {
        var result = await _mediator.Send(new DeleteBatchCommand(id));
        return result.IsSuccess
            ? NoContent()
            : StatusCode(result.StatusCode, new { error = new { code = "BATCH_ERROR", message = result.Error } });
    }
}
