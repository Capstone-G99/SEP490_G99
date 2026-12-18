using PianoBeauty.Application.Features.Receiving.Queries;
using MediatR;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Application.Features.Receiving.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/invoices")]
[Authorize]
public class InvoicesController : ControllerBase
{
    private readonly ISender _sender;

    public InvoicesController(ISender sender)
    {
        _sender = sender;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] string? contractNo = null)
    {
        return Ok(await _sender.Send(new ListInboundInvoicesQuery(string.IsNullOrWhiteSpace(contractNo) ? null : contractNo, true)));
    }

    [HttpGet("exchange-rate")]
    public async Task<IActionResult> GetLiveExchangeRate(
        [FromQuery] string baseCur = "JPY",
        [FromQuery] string targetCur = "VND",
        [FromQuery] string? date = null)
    {
        var query = new GetExchangeRateQuery(baseCur, targetCur, date);
        var rate = await _sender.Send(query);
        return Ok(rate);
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(string id)
    {
        var invoice = await _sender.Send(new GetInboundInvoiceQuery(id));
        return invoice == null ? InvoiceNotFound() : Ok(invoice);
    }

    [HttpGet("by-contract/{contractNo}")]
    public async Task<IActionResult> GetByContract(string contractNo)
    {
        return Ok(await _sender.Send(new ListInboundInvoicesQuery(contractNo, false)));
    }

    [HttpPost]
    public async Task<IActionResult> Save(
        [FromBody] CommercialInvoiceDto invoice,
        CancellationToken cancellationToken = default)
    {
        var result = await _sender.Send(new SaveCommercialInvoiceCommand(invoice), cancellationToken);
        if (!result.IsSuccess)
        {
            return BadRequest(new
            {
                error = new
                {
                    code = "INVALID_INVOICE_NO",
                    message = result.Error
                }
            });
        }

        return result.StatusCode == 201
                    ? CreatedAtAction(
                        nameof(GetById),
                        new
                    {
                        id = result.Data!.InvoiceId
                    },
                        result.Data)
                    : Ok(result.Data);
    }

    [HttpPost("{id}/original-file")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(50 * 1024 * 1024)]
    public async Task<IActionResult> UploadOriginalFile(string id, IFormFile file, CancellationToken cancellationToken)
    {
        using var stream = file?.OpenReadStream();
        var result = await _sender.Send(new UploadInvoiceOriginalCommand(id, file?.FileName ?? "", file?.ContentType, file?.Length ?? 0, stream), cancellationToken);
        if (result.IsSuccess)
        {
            return Ok(result.Data);
        }

        var message = result.Error switch
        {
            "NOT_FOUND" => "Không tìm thấy hóa đơn",
            "EMPTY_FILE" => "File hóa đơn không được để trống",
            "INVALID_FILE_TYPE" => "Chỉ chấp nhận PDF, Excel, CSV hoặc TXT",
            _ => result.Error
        };
        return StatusCode(result.StatusCode, new
        {
            error = new
            {
                code = result.Error,
                message
            }
        });
    }

    [HttpGet("{id}/original-file")]
    public async Task<IActionResult> DownloadOriginalFile(string id)
    {
        var invoice = await _sender.Send(new GetInboundInvoiceQuery(id));
        if (invoice == null)
        {
            return NotFound(new
            {
                error = new
                {
                    code = "NOT_FOUND",
                    message = "Không tìm thấy hóa đơn"
                }
            });
        }

        var original = await _sender.Send(new FindInvoiceFileQuery(invoice.InvoiceId, invoice.InvoiceNo));
        if (original == null)
        {
            return NotFound(new
            {
                error = new
                {
                    code = "ORIGINAL_FILE_NOT_FOUND",
                    message = "Hóa đơn chưa có file gốc"
                }
            });
        }

        return PhysicalFile(original.Path, GetContentType(original.Path), original.DownloadName, enableRangeProcessing: true);
    }

    private NotFoundObjectResult InvoiceNotFound()
    {
        return NotFound(new
        {
            error = new
            {
                code = "NOT_FOUND",
                message = "Không tìm thấy hóa đơn"
            }
        });
    }

    private static string GetContentType(string path)
    {
        return Path.GetExtension(path).ToLowerInvariant() switch
        {
            ".pdf" => "application/pdf",
            ".xlsx" => "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            ".xls" => "application/vnd.ms-excel",
            ".csv" => "text/csv",
            ".txt" => "text/plain",
            _ => "application/octet-stream"
        };
    }


    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateInvoice(string id, [FromBody] UpdateInvoiceDto dto)
    {
        var result = await _sender.Send(new UpdateCommercialInvoiceCommand(id, dto));
        if (result.IsSuccess)
        {
            return Ok(result.Data);
        }

        return result.StatusCode == 404 ? InvoiceNotFound()
                    : Conflict(new
                    {
                        error = new
                        {
                            code = "INVOICE_REIMPORT_REQUIRED",
                            message = result.Error
                        }
                    });
    }

    public class UpdatePaymentNoteDto
    {
        public string? PaymentNoteJson { get; set; }
    }

    [HttpPut("{id}/payment-note")]
    public async Task<IActionResult> UpdatePaymentNote(string id, [FromBody] UpdatePaymentNoteDto dto)
    {
        var invoice = await _sender.Send(new UpdateInvoicePaymentNoteCommand(id, dto.PaymentNoteJson));
        return invoice == null ? InvoiceNotFound()
            : Ok(new
            {
                message = "Lưu ghi chú hóa đơn thành công",
                invoiceId = invoice.InvoiceId,
                paymentNoteJson = invoice.PaymentNoteJson
            });
    }

    public class UpdateInvoiceStatusDto
    {
        public string Status { get; set; } = null!;
        public string? ContractStatus { get; set; }
    }

    [HttpPut("{id}/status")]
    public async Task<IActionResult> UpdateStatus(
        string id,
        [FromBody] UpdateInvoiceStatusDto dto,
        CancellationToken cancellationToken = default)
    {
        var result = await _sender.Send(new UpdateInvoiceStatusCommand(id, dto.Status, dto.ContractStatus), cancellationToken);
        if (result.IsSuccess)
        {
            return Ok(result.Data);
        }

        if (result.StatusCode == 404)
        {
            return NotFound(new
            {
                error = new
                {
                    code = "NOT_FOUND",
                    message = result.Error
                }
            });
        }

        return Conflict(new
        {
            error = new
            {
                code = "INVOICE_REIMPORT_REQUIRED",
                message = result.Error
            }
        });
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(string id)
    {
        return await _sender.Send(new DeleteCommercialInvoiceCommand(id)) ? NoContent() : InvoiceNotFound();
    }
}
