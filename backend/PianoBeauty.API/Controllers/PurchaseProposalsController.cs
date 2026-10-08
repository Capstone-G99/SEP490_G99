using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.PurchaseProposals.Commands;
using PianoBeauty.Application.Features.PurchaseProposals.DTOs;
using PianoBeauty.Application.Features.PurchaseProposals.Queries;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/purchase-proposals")]
[PermissionAuthorize(PermissionCodes.InventoryRead)]
public sealed class PurchaseProposalsController : ControllerBase
{
    private readonly IMediator _mediator;

    public PurchaseProposalsController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<PurchaseProposalDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll([FromQuery] string? status = null)
    {
        var result = await _mediator.Send(new GetPurchaseProposalsQuery(status));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "PURCHASE_PROPOSAL_ERROR", message = result.Error } });
    }

    [HttpGet("{id:long}")]
    [ProducesResponseType(typeof(PurchaseProposalDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetById(long id)
    {
        var result = await _mediator.Send(new GetPurchaseProposalByIdQuery(id));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "PURCHASE_PROPOSAL_ERROR", message = result.Error } });
    }

    [HttpPost]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(PurchaseProposalDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> Create([FromBody] CreatePurchaseProposalDto dto)
    {
        var result = await _mediator.Send(new CreatePurchaseProposalCommand(dto));
        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "PURCHASE_PROPOSAL_ERROR", message = result.Error } });
    }

    [HttpPost("{id:long}/approve")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    public async Task<IActionResult> Approve(long id)
    {
        var result = await _mediator.Send(new ReviewPurchaseProposalCommand(id, true, null));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "PURCHASE_PROPOSAL_REVIEW_ERROR", message = result.Error } });
    }

    [HttpPost("{id:long}/reject")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    public async Task<IActionResult> Reject(long id, [FromBody] ReviewPurchaseProposalDto? dto)
    {
        var result = await _mediator.Send(new ReviewPurchaseProposalCommand(id, false, dto?.Reason));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "PURCHASE_PROPOSAL_REVIEW_ERROR", message = result.Error } });
    }

    [HttpPost("{id:long}/purchase-order")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(PianoBeauty.Application.Features.Batches.DTOs.BatchDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> CreatePurchaseOrder(long id, [FromBody] CreatePurchaseOrderFromProposalDto dto)
    {
        var result = await _mediator.Send(new CreatePurchaseOrderFromProposalCommand(id, dto));
        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "PURCHASE_ORDER_ERROR", message = result.Error } });
    }
}
