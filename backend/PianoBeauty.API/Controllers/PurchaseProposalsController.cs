using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.PurchaseProposals.Commands;
using PianoBeauty.Application.Features.PurchaseProposals.DTOs;
using PianoBeauty.Application.Features.PurchaseProposals.Queries;

namespace PianoBeauty.API.Controllers;

/// <summary>
/// Manages purchase proposals raised from spare-part notes and the batches
/// (purchase orders) they convert into once approved. Read endpoints require
/// <c>inventory.read</c>; mutation endpoints require <c>inventory.write</c>.
/// </summary>
[ApiController]
[Route("api/v1/purchase-proposals")]
[PermissionAuthorize(PermissionCodes.InventoryRead)]
[Produces("application/json")]
public sealed class PurchaseProposalsController : ControllerBase
{
    private readonly IMediator _mediator;

    public PurchaseProposalsController(IMediator mediator)
    {
        _mediator = mediator;
    }

    /// <summary>
    /// List purchase proposals, optionally filtered by workflow status.
    /// </summary>
    /// <param name="status">Optional status filter (e.g. <c>Pending</c>, <c>Approved</c>, <c>Rejected</c>).</param>
    /// <returns>200 with the matching proposals.</returns>
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<PurchaseProposalDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetAll([FromQuery] string? status = null)
    {
        var result = await _mediator.Send(new GetPurchaseProposalsQuery(status));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "PURCHASE_PROPOSAL_ERROR", message = result.Error } });
    }

    /// <summary>
    /// Fetch a single purchase proposal including its line items.
    /// </summary>
    /// <param name="id">Purchase-proposal identifier.</param>
    /// <returns>200 with the proposal, or 404 if not found.</returns>
    [HttpGet("{id:long}")]
    [ProducesResponseType(typeof(PurchaseProposalDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetById(long id)
    {
        var result = await _mediator.Send(new GetPurchaseProposalByIdQuery(id));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "PURCHASE_PROPOSAL_ERROR", message = result.Error } });
    }

    /// <summary>
    /// Create a new purchase proposal (typically from one or more spare-part notes).
    /// </summary>
    /// <param name="dto">Proposal payload (title, supplier, warehouse, line items).</param>
    /// <returns>201 with the created proposal, or 400 if validation fails.</returns>
    [HttpPost]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(PurchaseProposalDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> Create([FromBody] CreatePurchaseProposalDto dto)
    {
        var result = await _mediator.Send(new CreatePurchaseProposalCommand(dto));
        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "PURCHASE_PROPOSAL_ERROR", message = result.Error } });
    }

    /// <summary>
    /// Approve a pending proposal so it can be converted into a purchase order.
    /// </summary>
    /// <param name="id">Purchase-proposal identifier to approve.</param>
    /// <returns>200 with the approved proposal, or 409 if the proposal is no longer pending.</returns>
    [HttpPost("{id:long}/approve")]
    [Microsoft.AspNetCore.Authorization.Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(PurchaseProposalDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> Approve(long id)
    {
        var result = await _mediator.Send(new ReviewPurchaseProposalCommand(id, true, null));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "PURCHASE_PROPOSAL_REVIEW_ERROR", message = result.Error } });
    }

    /// <summary>
    /// Reject a pending proposal with a free-text reason.
    /// </summary>
    /// <param name="id">Purchase-proposal identifier to reject.</param>
    /// <param name="dto">Optional payload carrying the rejection reason.</param>
    /// <returns>200 with the rejected proposal, or 409 if the proposal is no longer pending.</returns>
    [HttpPost("{id:long}/reject")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(PurchaseProposalDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> Reject(long id, [FromBody] ReviewPurchaseProposalDto? dto)
    {
        var result = await _mediator.Send(new ReviewPurchaseProposalCommand(id, false, dto?.Reason));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "PURCHASE_PROPOSAL_REVIEW_ERROR", message = result.Error } });
    }

    /// <summary>
    /// Convert an approved proposal into a purchase order (a <c>Batch</c> ready for receiving).
    /// </summary>
    /// <param name="id">Purchase-proposal identifier to convert.</param>
    /// <param name="dto">Conversion payload (expected delivery date, supplier reference, notes).</param>
    /// <returns>201 with the created batch, or 409 if the proposal is not approved.</returns>
    [HttpPost("{id:long}/purchase-order")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(PianoBeauty.Application.Features.Batches.DTOs.BatchDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> CreatePurchaseOrder(long id, [FromBody] CreatePurchaseOrderFromProposalDto dto)
    {
        var result = await _mediator.Send(new CreatePurchaseOrderFromProposalCommand(id, dto));
        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "PURCHASE_ORDER_ERROR", message = result.Error } });
    }
}
