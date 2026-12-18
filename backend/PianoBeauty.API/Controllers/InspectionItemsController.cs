using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.Inspections.Commands;
using PianoBeauty.Application.Features.Inspections.DTOs;
using PianoBeauty.Application.Features.Inspections.Queries;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/inspection-items")]
[PermissionAuthorize(PermissionCodes.InspectionRead)]
public sealed class InspectionItemsController : ControllerBase
{
    private readonly IMediator _mediator;

    public InspectionItemsController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<InspectionItemDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll(
        [FromQuery] long? inspectionId = null,
        CancellationToken cancellationToken = default)
    {
        var response = await _mediator.Send(
            new GetAllInspectionItemsQuery(inspectionId),
            cancellationToken);

        return response.IsSuccess
            ? Ok(response.Data)
            : StatusCode(response.StatusCode, Error(response.Error));
    }

    [HttpGet("{id:long}")]
    [ProducesResponseType(typeof(InspectionItemDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetById(
        long id,
        CancellationToken cancellationToken)
    {
        var response = await _mediator.Send(
            new GetInspectionItemByIdQuery(id),
            cancellationToken);

        return response.IsSuccess
            ? Ok(response.Data)
            : StatusCode(response.StatusCode, Error(response.Error));
    }

    [HttpPost]
    [PermissionAuthorize(PermissionCodes.InspectionWrite)]
    [ProducesResponseType(typeof(InspectionItemDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> Create(
        [FromBody] CreateInspectionItemDto dto,
        CancellationToken cancellationToken)
    {
        var response = await _mediator.Send(
            new CreateInspectionItemCommand(dto),
            cancellationToken);

        return response.IsSuccess
            ? StatusCode(response.StatusCode, response.Data)
            : StatusCode(response.StatusCode, Error(response.Error));
    }

    [HttpPut("{id:long}")]
    [PermissionAuthorize(PermissionCodes.InspectionWrite)]
    [ProducesResponseType(typeof(InspectionItemDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> Update(
        long id,
        [FromBody] UpdateInspectionItemDto dto,
        CancellationToken cancellationToken)
    {
        var response = await _mediator.Send(
            new UpdateInspectionItemCommand(id, dto),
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
            new DeleteInspectionItemCommand(id),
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
                code = "INSPECTION_ITEM_ERROR",
                message
            }
        };
    }
}
