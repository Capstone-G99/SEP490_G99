using MediatR;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Application.Features.Receiving.Queries;
using PianoBeauty.Domain;
using PianoBeauty.Infrastructure.Persistence;
using System.Text.Json;

namespace PianoBeauty.API.Controllers;

/// <summary>
/// FE6.1 Instrument Receiving (UC-56 … UC-60). Route shapes follow
/// <c>specs/api-contracts.md</c> §8.1-§8.4.
/// </summary>
[ApiController]
[Route("api/v1/receiving/records")]
[PermissionAuthorize(PermissionCodes.InventoryRead)]
public sealed class ReceivingController : ControllerBase
{
    private const string ErrorCode = "RECEIVING_ERROR";
    private readonly IMediator _mediator;

    public ReceivingController(IMediator mediator)
    {
        _mediator = mediator;
    }

    /// <summary>UC-56 — paged, filterable list of receiving records.</summary>
    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<ReceivingRecordSummaryDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetAll(
        [FromQuery] long? supplierId = null,
        [FromQuery] string? status = null,
        [FromQuery] string? search = null,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20)
    {
        var result = await _mediator.Send(new GetReceivingRecordsPagedQuery(
            supplierId, status, search, page, pageSize));

        return result.IsSuccess
            ? Ok(result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    /// <summary>UC-56 — full receiving record aggregate including lines and the latest inspection.</summary>
    [HttpGet("details")]
    [ProducesResponseType(typeof(IReadOnlyList<ReceivingRecordDto>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetDetails([FromQuery] long[] ids, CancellationToken ct)
    {
        if (ids.Length > 100) return BadRequest(new { error = new { code = ErrorCode, message = "Tá»‘i Ä‘a 100 phiáº¿u má»—i láº§n táº£i." } });
        var result = await _mediator.Send(new GetReceivingRecordsByIdsQuery(ids), ct);
        return result.IsSuccess ? Ok(result.Data) : Failure(result.StatusCode, result.Error);
    }

    [HttpGet("{id:long}")]
    [ProducesResponseType(typeof(ReceivingRecordDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetById(long id, [FromServices] PianoBeautyDbContext db, CancellationToken ct)
    {
        var result = await _mediator.Send(new GetReceivingRecordByIdQuery(id), ct);
        if (!result.IsSuccess || result.Data is not { } detail)
            return Failure(result.StatusCode, result.Error);

        if (!string.IsNullOrWhiteSpace(detail.InvoiceNo))
        {
            var invoice = await db.CommercialInvoices.AsNoTracking().FirstOrDefaultAsync(
                i => i.InvoiceNo == detail.InvoiceNo && i.ReceivingRecordId == id, ct);
            if (string.IsNullOrWhiteSpace(detail.SupplierName) && !string.IsNullOrWhiteSpace(invoice?.SellerName))
                detail.SupplierName = invoice.SellerName.Trim();

            if (invoice is not null && invoice.ReceivingCode == detail.ReceivingCode)
                detail.CanRecoverInvoiceDeduction = InvoiceReceivingController.IsInterruptedDeduction(detail.Status, detail.BatchId, invoice)
                    && !await db.WarehousePlacementTasks.AnyAsync(t => t.ReceivingRecordId == id, ct);
            if (detail.Status == ReceivingRecordStatus.Completed && !string.IsNullOrWhiteSpace(invoice?.ReceivingRecordJson))
            {
                try
                {
                    using var document = JsonDocument.Parse(invoice.ReceivingRecordJson);
                    if (document.RootElement.ValueKind == JsonValueKind.Object
                        && document.RootElement.TryGetProperty("items", out var items)
                        && items.ValueKind == JsonValueKind.Array)
                        detail.Items = items.Deserialize<List<InvoiceReceivedItemDto>>(InvoiceReceivingController.SnapshotJson);
                }
                catch (JsonException)
                {
                    // A legacy snapshot can use a different shape; the base receipt remains available.
                }
            }
        }
        return Ok(detail);
    }

    /// <summary>UC-57 — creates a receiving record header; supports batch receiving.</summary>
    [HttpPost]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(ReceivingRecordDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Create([FromBody] CreateReceivingRecordDto dto)
    {
        var result = await _mediator.Send(new CreateReceivingRecordCommand(dto));

        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    /// <summary>
    /// UC-57 (rollback) — xoá phiếu nhập còn ở trạng thái <c>Draft</c>.
    ///
    /// Dùng khi quá trình ghi nhận dòng nhập bị lỗi giữa chừng: header phiếu nhập
    /// đã tạo nhưng chỉ một phần dòng nhập được ghi thành công. Endpoint này dọn
    /// sạch phiếu nhập + toàn bộ dòng nhập của nó để Owner có thể tạo lại từ đầu
    /// mà không bị vướng dữ liệu dang dở.
    /// </summary>
    [HttpDelete("{id:long}")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(bool), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Delete(long id)
    {
        var result = await _mediator.Send(new DeleteReceivingRecordCommand(id));

        return result.IsSuccess
            ? Ok(result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    /// <summary>UC-58 — records one instrument line inside the receiving record.</summary>
    [HttpPost("{id:long}/instruments")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(ReceivingInstrumentDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> AddInstrument(
        long id,
        [FromBody] AddReceivingInstrumentDto dto)
    {
        var result = await _mediator.Send(new AddReceivingInstrumentCommand(id, dto));

        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    /// <summary>Adds one partial physical arrival (container/sub-lot) for a PO item.</summary>
    [HttpPost("{id:long}/quantity-entries")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(ReceivingRecordDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> AddQuantityEntry(
        long id,
        [FromBody] AddReceivingQuantityEntryDto dto)
    {
        var result = await _mediator.Send(new AddReceivingQuantityEntryCommand(id, dto));
        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    /// <summary>Updates a physical arrival entry (container/quantity/notes).</summary>
    [HttpPut("{id:long}/quantity-entries/{entryId:long}")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(ReceivingRecordDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdateQuantityEntry(
        long id,
        long entryId,
        [FromBody] UpdateReceivingQuantityEntryDto dto)
    {
        var result = await _mediator.Send(new UpdateReceivingQuantityEntryCommand(id, entryId, dto));
        return result.IsSuccess
            ? Ok(result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    /// <summary>Deletes a physical arrival entry.</summary>
    [HttpDelete("{id:long}/quantity-entries/{entryId:long}")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(ReceivingRecordDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> DeleteQuantityEntry(
        long id,
        long entryId)
    {
        var result = await _mediator.Send(new DeleteReceivingQuantityEntryCommand(id, entryId));
        return result.IsSuccess
            ? Ok(result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    /// <summary>Validates serial numbers against duplicates and existing database records.</summary>
    [HttpPost("{id:long}/validate-serials")]
    [ProducesResponseType(typeof(ValidateReceivingSerialsResultDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> ValidateSerials(
        long id,
        [FromBody] ValidateReceivingSerialsDto dto)
    {
        var result = await _mediator.Send(new ValidateReceivingSerialsQuery(id, dto));
        return Ok(result.Data);
    }

    /// <summary>Assigns or updates the Repair Technician responsible for quality inspection.</summary>
    [HttpPatch("{id:long}/technician")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(ReceivingRecordDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> AssignTechnician(
        long id,
        [FromBody] AssignReceivingTechnicianDto dto)
    {
        var result = await _mediator.Send(new AssignReceivingTechnicianCommand(id, dto));
        return result.IsSuccess
            ? Ok(result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    /// <summary>Completes receiving only when every accumulated actual quantity matches the PO.</summary>
    [HttpPost("{id:long}/confirm-quantity")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(ReceivingRecordDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> ConfirmQuantity(long id)
    {
        var result = await _mediator.Send(new ConfirmReceivingQuantityCommand(id));
        return result.IsSuccess
            ? Ok(result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    /// <summary>
    /// F-5: Finalises a receiving record whose PO contains only SparePart items.
    /// Increments SparePart.StockQuantity atomically; no Instrument materialisation.
    /// </summary>
    [HttpPost("{id:long}/confirm-spare-parts")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(ConfirmSparePartReceivingResultDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> ConfirmSpareParts(long id)
    {
        var result = await _mediator.Send(new ConfirmSparePartReceivingCommand(id));
        return result.IsSuccess
            ? Ok(result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    /// <summary>
    /// UC-60 — reports a discrepancy on a single line identified by
    /// <c>receivingInstrumentId</c> in the request body (the record is identified
    /// by the route).
    /// </summary>
    [HttpPost("{id:long}/discrepancy")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(ReceivingInstrumentDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> ReportDiscrepancy(
        long id,
        [FromBody] ReportReceivingDiscrepancyDto dto)
    {
        var result = await _mediator.Send(new ReportReceivingDiscrepancyCommand(id, dto));

        return result.IsSuccess
            ? Ok(result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    [HttpPost("{id:long}/quantity-discrepancy")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(DiscrepancyReportDto), StatusCodes.Status201Created)]
    public async Task<IActionResult> ReportQuantityDiscrepancy(
        long id,
        [FromBody] CreateQuantityDiscrepancyDto dto)
    {
        var result = await _mediator.Send(new CreateQuantityDiscrepancyCommand(id, dto.Notes));
        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    /// <summary>
    /// UC-59 — finalises inspection for the record. Materialises an
    /// <c>Instrument</c> plus an append-only <c>InventoryTransaction(Receipt)</c>
    /// for every passing line, inside a single transaction.
    /// </summary>
    [HttpPost("{id:long}/inspect")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(ReceivingRecordDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Inspect(
        long id,
        [FromBody] InspectReceivingRecordDto dto)
    {
        var result = await _mediator.Send(new InspectReceivingRecordCommand(id, dto));

        return result.IsSuccess
            ? Ok(result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    /// <summary>
    /// UC-58A — creates and assigns a warehouse-placement task for this receiving
    /// record. Every received instrument must already have an active target
    /// <c>INSTRUMENT</c> location; the placement items are generated server-side.
    /// </summary>
    [HttpPost("{id:long}/placement-tasks")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(WarehousePlacementTaskDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> CreatePlacementTask(
        long id,
        [FromBody] CreateWarehousePlacementTaskDto dto)
    {
        var result = await _mediator.Send(new CreateWarehousePlacementTaskCommand(id, dto));

        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    /// <summary>
    /// UC-58A — Business Owner confirms the instruments physically entered the
    /// warehouse. The receiving record moves to <c>Completed</c> and the linked
    /// PO batch is closed.
    /// </summary>
    [HttpPost("{id:long}/confirm-warehouse-receipt")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    [ProducesResponseType(typeof(ReceivingRecordDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> ConfirmWarehouseReceipt(long id)
    {
        var result = await _mediator.Send(new ConfirmWarehouseReceiptCommand(id));

        return result.IsSuccess
            ? Ok(result.Data)
            : Failure(result.StatusCode, result.Error);
    }

    private ActionResult Failure(int statusCode, string? message) =>
        StatusCode(statusCode, new { error = new { code = ErrorCode, message } });
}
