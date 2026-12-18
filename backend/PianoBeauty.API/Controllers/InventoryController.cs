using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Inventory.Queries;

namespace PianoBeauty.API.Controllers;

/// <summary>
/// FE2 inventory movements (UC-15, UC-16) and FE6.4 / FE6.5 stock adjustments
/// (UC-62 … UC-67). Route shapes follow <c>specs/api-contracts.md</c> §4.5
/// (transfer) and §8.13-§8.14 (adjustments).
/// </summary>
[ApiController]
[Route("api/v1/inventory")]
[PermissionAuthorize(PermissionCodes.InventoryRead)]
public sealed class InventoryController : ControllerBase
{
    private const string ErrorCode = "INVENTORY_ERROR";
    private readonly IMediator _mediator;

    public InventoryController(IMediator mediator)
    {
        _mediator = mediator;
    }

    /// <summary>
    /// UC-16 — moves one instrument to another warehouse location and appends the
    /// paired <c>TransferOut</c> / <c>TransferIn</c> transactions.
    /// </summary>
    [HttpPost("transfer")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(TransferInventoryResultDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Transfer([FromBody] TransferInventoryDto dto)
    {
        var result = await _mediator.Send(new TransferInventoryCommand(dto));

        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    /// <summary>
    /// UC-16B — previews New/Used areas, brand aisles, and gap-filling moves.
    /// This endpoint is read-only and never relocates an instrument.
    /// </summary>
    [HttpGet("smart-arrangement/preview")]
    [ProducesResponseType(typeof(SmartArrangementPreviewDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> PreviewSmartArrangement()
    {
        var result = await _mediator.Send(new PreviewSmartArrangementQuery());
        return result.IsSuccess ? Ok(result.Data) : Failure(result.StatusCode, result.Error);
    }

    /// <summary>
    /// UC-16B — applies a previously previewed plan after revalidating that the
    /// warehouse state has not changed.
    /// </summary>
    [HttpPost("smart-arrangement/apply")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(ApplySmartArrangementResultDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> ApplySmartArrangement([FromBody] ApplySmartArrangementDto dto)
    {
        var result = await _mediator.Send(new ApplySmartArrangementCommand(dto));
        return result.IsSuccess ? Ok(result.Data) : Failure(result.StatusCode, result.Error);
    }

    /// <summary>
    /// Issues one or more individually tracked instruments from their current warehouses
    /// and appends one immutable <c>Outbound</c> movement transaction per instrument.
    /// </summary>
    [HttpPost("outbound")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(OutboundTransactionResultDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> CreateOutbound([FromBody] CreateOutboundTransactionDto dto)
    {
        var result = await _mediator.Send(new CreateOutboundTransactionCommand(dto));

        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    /// <summary>UC-62 … UC-64 — files a one-off adjustment awaiting manager review.</summary>
    [HttpPost("adjustments")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(StockAdjustmentDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> CreateAdjustment([FromBody] CreateStockAdjustmentDto dto)
    {
        var result = await _mediator.Send(new CreateStockAdjustmentCommand(dto));

        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    /// <summary>UC-65 — paged, filterable list of adjustments for the review grid.</summary>
    [HttpGet("adjustments")]
    [ProducesResponseType(typeof(PagedResult<StockAdjustmentSummaryDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetAdjustments(
        [FromQuery] long? instrumentId = null,
        [FromQuery] string? adjustmentType = null,
        [FromQuery] string? status = null,
        [FromQuery] DateTime? from = null,
        [FromQuery] DateTime? to = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20)
    {
        var result = await _mediator.Send(new GetStockAdjustmentsPagedQuery(
            instrumentId, adjustmentType, status, from, to, page, pageSize));

        return result.IsSuccess
            ? Ok(result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    /// <summary>UC-65 — full detail of one adjustment including its review outcome.</summary>
    [HttpGet("adjustments/{id:long}")]
    [ProducesResponseType(typeof(StockAdjustmentDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetAdjustmentById(long id)
    {
        var result = await _mediator.Send(new GetStockAdjustmentByIdQuery(id));

        return result.IsSuccess
            ? Ok(result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    /// <summary>
    /// UC-66 — manager approves a pending adjustment. Appends the
    /// <c>Adjustment</c> transaction; <c>Lost</c> items move to <c>Scrapped</c>.
    /// </summary>
    [HttpPost("adjustments/{id:long}/approve")]
    [PermissionAuthorize(PermissionCodes.InventoryAdjustApprove)]
    [ProducesResponseType(typeof(StockAdjustmentDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> ApproveAdjustment(long id)
    {
        var result = await _mediator.Send(new ApproveStockAdjustmentCommand(id));

        return result.IsSuccess
            ? Ok(result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    /// <summary>
    /// UC-67 — manager rejects a pending adjustment. No transaction is appended
    /// and the instrument is left untouched.
    /// </summary>
    [HttpPost("adjustments/{id:long}/reject")]
    [PermissionAuthorize(PermissionCodes.InventoryAdjustApprove)]
    [ProducesResponseType(typeof(StockAdjustmentDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> RejectAdjustment(
        long id,
        [FromBody] RejectStockAdjustmentDto dto)
    {
        var result = await _mediator.Send(new RejectStockAdjustmentCommand(id, dto));

        return result.IsSuccess
            ? Ok(result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    /// <summary>
    /// FE2.1 UC-11 / specs/api-contracts.md §4.4 — searches the append-only
    /// movement log. Newest first; filters combine with AND.
    /// </summary>
    [HttpGet("transactions")]
    [ProducesResponseType(typeof(PagedResult<InventoryTransactionDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetTransactions(
        [FromQuery] long? instrumentId = null,
        [FromQuery] string? type = null,
        [FromQuery] DateTime? from = null,
        [FromQuery] DateTime? to = null,
        [FromQuery] long? performedBy = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20)
    {
        var result = await _mediator.Send(new GetInventoryTransactionsPagedQuery(
            instrumentId, type, from, to, performedBy, page, pageSize));

        return result.IsSuccess
            ? Ok(result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    private ActionResult Failure(int statusCode, string? message)
    {
        return StatusCode(statusCode, new
        {
            error = new
            {
                code = ErrorCode,
                message
            }
        });
    }
}
