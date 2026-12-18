using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.Inspections.Commands;
using PianoBeauty.Application.Features.Inspections.DTOs;
using PianoBeauty.Application.Features.Inspections.Queries;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/inspections")]
[PermissionAuthorize(PermissionCodes.InspectionRead)]
public sealed class InspectionsController : ControllerBase
{
    private readonly IMediator _mediator;

    public InspectionsController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<InspectionDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll(
        [FromQuery] long? instrumentId = null,
        [FromQuery] long? inspectorId = null,
        [FromQuery] string? result = null,
        CancellationToken cancellationToken = default)
    {
        var response = await _mediator.Send(
            new GetAllInspectionsQuery(instrumentId, inspectorId, result),
            cancellationToken);

        return response.IsSuccess
            ? Ok(response.Data)
            : StatusCode(response.StatusCode, Error(response.Error));
    }

    [HttpGet("history")]
    [ProducesResponseType(typeof(IReadOnlyList<InspectionDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetHistory(
        [FromQuery] long instrumentId,
        CancellationToken cancellationToken)
    {
        var response = await _mediator.Send(
            new GetInspectionHistoryQuery(instrumentId),
            cancellationToken);

        return response.IsSuccess
            ? Ok(response.Data)
            : StatusCode(response.StatusCode, Error(response.Error));
    }

    [HttpGet("{id:long}")]
    [ProducesResponseType(typeof(InspectionDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetById(
        long id,
        CancellationToken cancellationToken)
    {
        var response = await _mediator.Send(
            new GetInspectionByIdQuery(id),
            cancellationToken);

        return response.IsSuccess
            ? Ok(response.Data)
            : StatusCode(response.StatusCode, Error(response.Error));
    }

    [HttpPost]
    [PermissionAuthorize(PermissionCodes.InspectionWrite)]
    [ProducesResponseType(typeof(InspectionDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> Create(
        [FromBody] CreateInspectionDto dto,
        CancellationToken cancellationToken)
    {
        var response = await _mediator.Send(
            new CreateInspectionCommand(dto),
            cancellationToken);

        return response.IsSuccess
            ? StatusCode(response.StatusCode, response.Data)
            : StatusCode(response.StatusCode, Error(response.Error));
    }

    [HttpPost("complete")]
    [PermissionAuthorize(PermissionCodes.InspectionWrite)]
    [ProducesResponseType(typeof(InspectionDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> Complete(
        [FromBody] CompleteInspectionDto dto,
        CancellationToken cancellationToken)
    {
        var response = await _mediator.Send(
            new CompleteInspectionCommand(dto),
            cancellationToken);

        return response.IsSuccess
            ? StatusCode(response.StatusCode, response.Data)
            : StatusCode(response.StatusCode, Error(response.Error));
    }

    [HttpPut("{id:long}")]
    [PermissionAuthorize(PermissionCodes.InspectionWrite)]
    [ProducesResponseType(typeof(InspectionDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> Update(
        long id,
        [FromBody] UpdateInspectionDto dto,
        CancellationToken cancellationToken)
    {
        var response = await _mediator.Send(
            new UpdateInspectionCommand(id, dto),
            cancellationToken);

        return response.IsSuccess
            ? Ok(response.Data)
            : StatusCode(response.StatusCode, Error(response.Error));
    }

    [HttpDelete("{id:long}")]
    [PermissionAuthorize(PermissionCodes.InspectionWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(
        long id,
        CancellationToken cancellationToken)
    {
        var response = await _mediator.Send(
            new DeleteInspectionCommand(id),
            cancellationToken);

        return response.IsSuccess
            ? NoContent()
            : StatusCode(response.StatusCode, Error(response.Error));
    }

    private static object Error(string? message)
    {
        return new
        {
            error = new
            {
                code = "INSPECTION_ERROR",
                message
            }
        };
    }
}
