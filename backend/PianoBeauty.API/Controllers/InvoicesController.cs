using PianoBeauty.Application.Features.Receiving.Queries;
using MediatR;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Application.Features.Receiving.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/invoices")]
[Authorize]
public class InvoicesController : ControllerBase
{
    private readonly ISender _sender;
    private readonly IWebHostEnvironment _environment;

    public InvoicesController(IWebHostEnvironment environment, ISender sender)
    {
        _environment = environment;
        _sender = sender;
    }

    [HttpGet]
    [PermissionAuthorize(PermissionCodes.InvoiceRead)]
    public async Task<IActionResult> GetAll([FromQuery] string? contractNo = null)
    {
        return Ok(await _sender.Send(new ListInboundInvoicesQuery(string.IsNullOrWhiteSpace(contractNo) ? null : contractNo, true)));
    }

    [HttpGet("exchange-rate")]
    [PermissionAuthorize(PermissionCodes.InvoiceRead)]
    public async Task<IActionResult> GetLiveExchangeRate([FromQuery] string baseCur = "JPY", [FromQuery] string targetCur = "VND", [FromQuery] string? date = null)
    {
        try
        {
            using var client = new HttpClient { Timeout = TimeSpan.FromSeconds(5) };
            if (!string.IsNullOrWhiteSpace(date))
            {
                var cleanDate = date.Trim();
                if (cleanDate.Length >= 10) cleanDate = cleanDate[..10];
                try
                {
                    var histUrl = $"https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@{cleanDate}/v1/currencies/{baseCur.ToLower()}.json";
                    var histRes = await client.GetStringAsync(histUrl);
                    using var histDoc = System.Text.Json.JsonDocument.Parse(histRes);
                    if (histDoc.RootElement.TryGetProperty(baseCur.ToLower(), out var baseEl) &&
                        baseEl.TryGetProperty(targetCur.ToLower(), out var targetEl))
                    {
                        var rate = targetEl.GetDecimal();
                        return Ok(new { baseCurrency = baseCur, targetCurrency = targetCur, rate, source = "jsdelivr-currency-api", date = cleanDate, updatedAt = DateTime.UtcNow });
                    }
                }
                catch { /* fallback to latest */ }
            }

            var res = await client.GetStringAsync($"https://open.er-api.com/v6/latest/{baseCur}");
            using var doc = System.Text.Json.JsonDocument.Parse(res);
            if (doc.RootElement.TryGetProperty("rates", out var rates) &&
                rates.TryGetProperty(targetCur, out var rateEl))
            {
                var rate = rateEl.GetDecimal();
                return Ok(new { baseCurrency = baseCur, targetCurrency = targetCur, rate, source = "open.er-api.com", updatedAt = DateTime.UtcNow });
            }
        }
        catch
        {
            // fallback
        }

        return Ok(new { baseCurrency = baseCur, targetCurrency = targetCur, rate = 165.0m, source = "default", updatedAt = DateTime.UtcNow });
    }

    [HttpGet("{id}")]
    [PermissionAuthorize(PermissionCodes.InvoiceRead)]
    public async Task<IActionResult> GetById(string id)
    {
        var invoice = await _sender.Send(new GetInboundInvoiceQuery(id));
        return invoice == null ? InvoiceNotFound() : Ok(invoice);
    }

    [HttpGet("by-contract/{contractNo}")]
    [PermissionAuthorize(PermissionCodes.InvoiceRead)]
    public async Task<IActionResult> GetByContract(string contractNo)
    {
        return Ok(await _sender.Send(new ListInboundInvoicesQuery(contractNo, false)));
    }

    [HttpPost]
    [PermissionAuthorize(PermissionCodes.InvoiceManage)]
    public async Task<IActionResult> Save([FromBody] CommercialInvoiceDto invoice, CancellationToken ct = default)
    {
        var result = await _sender.Send(new SaveCommercialInvoiceCommand(invoice), ct);
        if (!result.IsSuccess)
            return BadRequest(new { error = new { code = "INVALID_INVOICE_NO", message = result.Error } });
        return result.StatusCode == 201
            ? CreatedAtAction(nameof(GetById), new { id = result.Data!.InvoiceId }, result.Data)
            : Ok(result.Data);
    }

    [HttpPost("{id}/original-file")]
    [PermissionAuthorize(PermissionCodes.InvoiceManage)]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(50 * 1024 * 1024)]
    public async Task<IActionResult> UploadOriginalFile(string id, IFormFile file, CancellationToken ct)
    {
        using var stream = file?.OpenReadStream();
        var result = await _sender.Send(new UploadInvoiceOriginalCommand(id, file?.FileName ?? "", file?.ContentType, file?.Length ?? 0, stream), ct);
        if (result.IsSuccess) return Ok(result.Data);
        var message = result.Error switch
        {
            "NOT_FOUND" => "Không tìm thấy hóa đơn",
            "EMPTY_FILE" => "File hóa đơn không được để trống",
            "INVALID_FILE_TYPE" => "Chỉ chấp nhận PDF, Excel, CSV hoặc TXT",
            _ => result.Error
        };
        return StatusCode(result.StatusCode, new { error = new { code = result.Error, message } });
    }

    [HttpGet("{id}/original-file")]
    [PermissionAuthorize(PermissionCodes.InvoiceRead)]
    public async Task<IActionResult> DownloadOriginalFile(string id)
    {
        var invoice = await _sender.Send(new GetInboundInvoiceQuery(id));
        if (invoice == null)
        {
            return NotFound(new { error = new { code = "NOT_FOUND", message = "Không tìm thấy hóa đơn" } });
        }

        var directory = GetOriginalFileDirectory();
        var filePath = Directory.GetFiles(directory, $"{invoice.InvoiceId}.*")
            .FirstOrDefault(path => !string.Equals(Path.GetExtension(path), ".name", StringComparison.OrdinalIgnoreCase));
        if (filePath == null)
        {
            return NotFound(new { error = new { code = "ORIGINAL_FILE_NOT_FOUND", message = "Hóa đơn chưa có file gốc" } });
        }

        var namePath = Path.Combine(directory, $"{invoice.InvoiceId}.name");
        var downloadName = System.IO.File.Exists(namePath)
            ? Path.GetFileName(await System.IO.File.ReadAllTextAsync(namePath))
            : $"{invoice.InvoiceNo}{Path.GetExtension(filePath)}";
        return PhysicalFile(filePath, GetContentType(filePath), downloadName, enableRangeProcessing: true);
    }

    private NotFoundObjectResult InvoiceNotFound()
        => NotFound(new { error = new { code = "NOT_FOUND", message = "Không tìm thấy hóa đơn" } });

    private string GetOriginalFileDirectory()
    {
        var directory = Path.Combine(_environment.ContentRootPath, "App_Data", "commercial-invoice-files");
        Directory.CreateDirectory(directory);
        return directory;
    }

    private static string GetContentType(string path) => Path.GetExtension(path).ToLowerInvariant() switch
    {
        ".pdf" => "application/pdf",
        ".xlsx" => "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        ".xls" => "application/vnd.ms-excel",
        ".csv" => "text/csv",
        ".txt" => "text/plain",
        _ => "application/octet-stream"
    };


    [HttpPut("{id}")]
    [PermissionAuthorize(PermissionCodes.InvoiceManage)]
    public async Task<IActionResult> UpdateInvoice(string id, [FromBody] UpdateInvoiceDto dto)
    {
        var result = await _sender.Send(new UpdateCommercialInvoiceCommand(id, dto));
        if (result.IsSuccess) return Ok(result.Data);
        return result.StatusCode == 404 ? InvoiceNotFound()
            : Conflict(new { error = new { code = "INVOICE_REIMPORT_REQUIRED", message = result.Error } });
    }

    public class UpdatePaymentNoteDto
    {
        public string? PaymentNoteJson { get; set; }
    }

    [HttpPut("{id}/payment-note")]
    [PermissionAuthorize(PermissionCodes.InvoiceManage)]
    public async Task<IActionResult> UpdatePaymentNote(string id, [FromBody] UpdatePaymentNoteDto dto)
    {
        var invoice = await _sender.Send(new UpdateInvoicePaymentNoteCommand(id, dto.PaymentNoteJson));
        return invoice == null ? InvoiceNotFound()
            : Ok(new { message = "Lưu ghi chú hóa đơn thành công", invoiceId = invoice.InvoiceId, paymentNoteJson = invoice.PaymentNoteJson });
    }

    public class UpdateInvoiceStatusDto
    {
        public string Status { get; set; } = null!;
        public string? ContractStatus { get; set; }
    }

    [HttpPut("{id}/status")]
    [PermissionAuthorize(PermissionCodes.InvoiceManage)]
    public async Task<IActionResult> UpdateStatus(string id, [FromBody] UpdateInvoiceStatusDto dto, CancellationToken ct = default)
    {
        var result = await _sender.Send(new UpdateInvoiceStatusCommand(id, dto.Status, dto.ContractStatus), ct);
        if (result.IsSuccess) return Ok(result.Data);
        if (result.StatusCode == 404) return NotFound(new { error = new { code = "NOT_FOUND", message = result.Error } });
        return Conflict(new { error = new { code = "INVOICE_REIMPORT_REQUIRED", message = result.Error } });
    }

    [HttpDelete("{id}")]
    [PermissionAuthorize(PermissionCodes.InvoiceManage)]
    public async Task<IActionResult> Delete(string id)
    {
        return await _sender.Send(new DeleteCommercialInvoiceCommand(id)) ? NoContent() : InvoiceNotFound();
    }
}
