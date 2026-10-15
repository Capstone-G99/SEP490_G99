using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.Batches.Commands;
using PianoBeauty.Application.Features.Batches.DTOs;
using PianoBeauty.Application.Features.Batches.Queries;
using System.Security;
using System.Text;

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

    [HttpGet("{id:long}/export")]
    public async Task<IActionResult> Export(long id)
    {
        var result = await _mediator.Send(new GetBatchByIdQuery(id));
        if (!result.IsSuccess || result.Data is null)
            return StatusCode(result.StatusCode, new { error = new { code = "BATCH_ERROR", message = result.Error } });

        var batch = result.Data;
        static string X(object? value) => SecurityElement.Escape(Convert.ToString(value, System.Globalization.CultureInfo.InvariantCulture)) ?? string.Empty;
        var rows = string.Join(string.Empty, batch.BatchItems.Select((item, index) =>
            $"<Row><Cell><Data ss:Type=\"Number\">{index + 1}</Data></Cell>" +
            $"<Cell><Data ss:Type=\"String\">{X(item.InstrumentTypeName ?? item.InstrumentTypeId.ToString())}</Data></Cell>" +
            $"<Cell><Data ss:Type=\"String\">{X(item.ModelName ?? item.ModelId.ToString())}</Data></Cell>" +
            $"<Cell><Data ss:Type=\"String\">{X(item.InstrumentName)}</Data></Cell>" +
            $"<Cell><Data ss:Type=\"String\">{X(item.Condition)}</Data></Cell>" +
            $"<Cell><Data ss:Type=\"Number\">{item.Quantity}</Data></Cell>" +
            $"<Cell><Data ss:Type=\"Number\">{item.ProposedPurchasePrice}</Data></Cell></Row>"));
        var xml = "<?xml version=\"1.0\" encoding=\"utf-8\"?>" +
            "<Workbook xmlns=\"urn:schemas-microsoft-com:office:spreadsheet\" xmlns:ss=\"urn:schemas-microsoft-com:office:spreadsheet\">" +
            "<Worksheet ss:Name=\"Purchase Order\"><Table>" +
            $"<Row><Cell><Data ss:Type=\"String\">Mã PO</Data></Cell><Cell><Data ss:Type=\"String\">{X(batch.BatchCode)}</Data></Cell></Row>" +
            $"<Row><Cell><Data ss:Type=\"String\">Đề xuất mua</Data></Cell><Cell><Data ss:Type=\"String\">{X(batch.PurchaseProposalCode)}</Data></Cell></Row>" +
            $"<Row><Cell><Data ss:Type=\"String\">Nhà cung cấp</Data></Cell><Cell><Data ss:Type=\"String\">{X(batch.Supplier?.SupplierName)}</Data></Cell></Row>" +
            "<Row><Cell><Data ss:Type=\"String\">STT</Data></Cell><Cell><Data ss:Type=\"String\">Loại</Data></Cell><Cell><Data ss:Type=\"String\">Model</Data></Cell><Cell><Data ss:Type=\"String\">Tên đàn</Data></Cell><Cell><Data ss:Type=\"String\">Tình trạng</Data></Cell><Cell><Data ss:Type=\"String\">Số lượng</Data></Cell><Cell><Data ss:Type=\"String\">Đơn giá</Data></Cell></Row>" +
            rows + "</Table></Worksheet></Workbook>";

        return File(Encoding.UTF8.GetBytes(xml), "application/vnd.ms-excel", $"{batch.BatchCode}.xls");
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

    [HttpPatch("{id:long}/status")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(typeof(BatchDto), 200)]
    public async Task<IActionResult> UpdateStatus(long id, [FromBody] UpdateBatchStatusDto dto)
    {
        var result = await _mediator.Send(new UpdateBatchCommand(id, new UpdateBatchDto { Status = dto.Status }));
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
