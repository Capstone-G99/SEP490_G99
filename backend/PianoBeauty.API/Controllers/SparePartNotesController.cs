using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.PurchaseProposals.DTOs;
using PianoBeauty.Application.Features.SparePartNotes.Commands;
using PianoBeauty.Application.Features.SparePartNotes.DTOs;
using PianoBeauty.Application.Features.SparePartNotes.Queries;

namespace PianoBeauty.API.Controllers;

/// <summary>
/// REST API cho Note đề xuất mua Linh kiện (FE4 trong specs/features.md).
/// Cho phép Manager tạo Note từ các Linh kiện dưới ngưỡng, lưu lại và/hoặc
/// chuyển Note thành Purchase Proposal 1 click.
/// </summary>
[ApiController]
[Route("api/v1/spare-part-notes")]
[PermissionAuthorize(PermissionCodes.SparePartNoteManage)]
public sealed class SparePartNotesController : ControllerBase
{
    private readonly IMediator _mediator;

    public SparePartNotesController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<SparePartNoteDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll([FromQuery] string? status = null)
    {
        var result = await _mediator.Send(new GetSparePartNotesQuery(status));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "NOTE_ERROR", message = result.Error } });
    }

    [HttpGet("{id:long}")]
    [ProducesResponseType(typeof(SparePartNoteDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetById(long id)
    {
        var result = await _mediator.Send(new GetSparePartNoteByIdQuery(id));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "NOTE_ERROR", message = result.Error } });
    }

    [HttpPost]
    [ProducesResponseType(typeof(SparePartNoteDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> Create([FromBody] CreateSparePartNoteDto dto)
    {
        var result = await _mediator.Send(new CreateSparePartNoteCommand(dto));
        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "NOTE_ERROR", message = result.Error } });
    }

    [HttpPut("{id:long}")]
    [ProducesResponseType(typeof(SparePartNoteDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> Update(long id, [FromBody] UpdateSparePartNoteDto dto)
    {
        var result = await _mediator.Send(new UpdateSparePartNoteCommand(id, dto));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "NOTE_ERROR", message = result.Error } });
    }

    [HttpDelete("{id:long}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(long id)
    {
        var result = await _mediator.Send(new DeleteSparePartNoteCommand(id));
        return result.IsSuccess
            ? NoContent()
            : StatusCode(result.StatusCode, new { error = new { code = "NOTE_ERROR", message = result.Error } });
    }

    /// <summary>
    /// Chuyển Note thành Purchase Proposal với sparePartItems pre-filled.
    /// Sau khi convert thành công, Note ở trạng thái "Converted" và không thể convert lại.
    /// </summary>
    [HttpPost("{id:long}/convert")]
    [ProducesResponseType(typeof(PurchaseProposalDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> ConvertToProposal(long id)
    {
        var result = await _mediator.Send(new ConvertNoteToProposalCommand(id));
        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "NOTE_ERROR", message = result.Error } });
    }
}