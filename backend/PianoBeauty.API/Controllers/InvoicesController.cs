using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/invoices")]
[AllowAnonymous]
public class InvoicesController : ControllerBase
{
    private readonly PianoBeautyDbContext _dbContext;
    private readonly IWebHostEnvironment _environment;

    public InvoicesController(PianoBeautyDbContext dbContext, IWebHostEnvironment environment)
    {
        _dbContext = dbContext;
        _environment = environment;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] string? contractNo = null)
    {
        var query = _dbContext.CommercialInvoices.AsQueryable();
        if (!string.IsNullOrWhiteSpace(contractNo))
        {
            query = query.Where(i => i.ContractNo != null && i.ContractNo.ToLower() == contractNo.ToLower());
        }

        var invoices = await query
            .OrderByDescending(i => i.CreatedAt)
            .ToListAsync();
        return Ok(invoices);
    }

    [HttpGet("exchange-rate")]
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
    public async Task<IActionResult> GetById(string id)
    {
        CommercialInvoice? invoice = null;
        if (long.TryParse(id, out var numId))
        {
            invoice = await _dbContext.CommercialInvoices.FindAsync(numId);
        }

        if (invoice == null)
        {
            invoice = await _dbContext.CommercialInvoices
                .FirstOrDefaultAsync(i => i.InvoiceNo.ToLower() == id.ToLower());
        }

        if (invoice == null)
        {
            return NotFound(new { error = new { code = "NOT_FOUND", message = "Không tìm thấy hóa đơn" } });
        }

        return Ok(invoice);
    }

    [HttpGet("by-contract/{contractNo}")]
    public async Task<IActionResult> GetByContract(string contractNo)
    {
        var invoices = await _dbContext.CommercialInvoices
            .Where(i => i.ContractNo != null && i.ContractNo.ToLower() == contractNo.ToLower())
            .ToListAsync();
        return Ok(invoices);
    }

    [HttpPost]
    public async Task<IActionResult> Save([FromBody] CommercialInvoice invoice)
    {
        if (string.IsNullOrWhiteSpace(invoice.InvoiceNo))
        {
            return BadRequest(new { error = new { code = "INVALID_INVOICE_NO", message = "Mã số hóa đơn không được để trống" } });
        }

        var existing = await _dbContext.CommercialInvoices
            .FirstOrDefaultAsync(i => i.InvoiceId == invoice.InvoiceId || (i.InvoiceNo.ToLower() == invoice.InvoiceNo.ToLower() && i.ContractNo == invoice.ContractNo));

        if (existing != null)
        {
            existing.ContractNo = invoice.ContractNo;
            existing.ContractId = invoice.ContractId;
            existing.InvoiceDate = invoice.InvoiceDate;
            existing.SellerName = invoice.SellerName;
            existing.SellerAddress = invoice.SellerAddress;
            existing.BuyerName = invoice.BuyerName;
            existing.BuyerAddress = invoice.BuyerAddress;
            existing.PortOfLoading = invoice.PortOfLoading;
            existing.PortOfDischarge = invoice.PortOfDischarge;
            existing.TotalUnits = invoice.TotalUnits;
            existing.TotalAmount = invoice.TotalAmount;
            existing.Currency = invoice.Currency ?? "JPY";
            existing.ReconciliationStatus = invoice.ReconciliationStatus ?? "PENDING";
            existing.ReconciliationSummary = invoice.ReconciliationSummary;
            if (!string.IsNullOrWhiteSpace(invoice.Status)) existing.Status = invoice.Status;
            existing.ItemsJson = invoice.ItemsJson;
            if (invoice.PaymentNoteJson != null) existing.PaymentNoteJson = invoice.PaymentNoteJson;
            existing.UpdatedAt = DateTime.UtcNow;

            await _dbContext.SaveChangesAsync();
            return Ok(existing);
        }
        else
        {
            invoice.CreatedAt = DateTime.UtcNow;
            invoice.UpdatedAt = DateTime.UtcNow;
            if (string.IsNullOrWhiteSpace(invoice.Status)) invoice.Status = "Confirmed";

            await _dbContext.CommercialInvoices.AddAsync(invoice);
            await _dbContext.SaveChangesAsync();
            return CreatedAtAction(nameof(GetById), new { id = invoice.InvoiceId }, invoice);
        }
    }

    [HttpPost("{id}/original-file")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(50 * 1024 * 1024)]
    public async Task<IActionResult> UploadOriginalFile(string id, IFormFile file)
    {
        var invoice = await FindInvoiceAsync(id);
        if (invoice == null)
        {
            return NotFound(new { error = new { code = "NOT_FOUND", message = "Không tìm thấy hóa đơn" } });
        }

        if (file == null || file.Length == 0)
        {
            return BadRequest(new { error = new { code = "EMPTY_FILE", message = "File hóa đơn không được để trống" } });
        }

        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        var allowedExtensions = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { ".pdf", ".xlsx", ".xls", ".csv", ".txt" };
        if (!allowedExtensions.Contains(extension))
        {
            return BadRequest(new { error = new { code = "INVALID_FILE_TYPE", message = "Chỉ chấp nhận PDF, Excel, CSV hoặc TXT" } });
        }

        var directory = GetOriginalFileDirectory();
        foreach (var oldFile in Directory.GetFiles(directory, $"{invoice.InvoiceId}.*"))
        {
            System.IO.File.Delete(oldFile);
        }

        var filePath = Path.Combine(directory, $"{invoice.InvoiceId}{extension}");
        await using (var output = new FileStream(filePath, FileMode.Create, FileAccess.Write, FileShare.None))
        {
            await file.CopyToAsync(output);
        }
        await System.IO.File.WriteAllTextAsync(
            Path.Combine(directory, $"{invoice.InvoiceId}.name"),
            Path.GetFileName(file.FileName));

        return Ok(new { invoice.InvoiceId, invoice.InvoiceNo, fileName = Path.GetFileName(file.FileName), size = file.Length });
    }

    [HttpGet("{id}/original-file")]
    public async Task<IActionResult> DownloadOriginalFile(string id)
    {
        var invoice = await FindInvoiceAsync(id);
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

    private async Task<CommercialInvoice?> FindInvoiceAsync(string id)
    {
        if (long.TryParse(id, out var numericId))
        {
            var byId = await _dbContext.CommercialInvoices.FindAsync(numericId);
            if (byId != null) return byId;
        }
        return await _dbContext.CommercialInvoices.FirstOrDefaultAsync(i => i.InvoiceNo.ToLower() == id.ToLower());
    }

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

    public class UpdatePaymentNoteDto
    {
        public string? PaymentNoteJson { get; set; }
    }

    [HttpPut("{id}/payment-note")]
    public async Task<IActionResult> UpdatePaymentNote(string id, [FromBody] UpdatePaymentNoteDto dto)
    {
        CommercialInvoice? invoice = null;
        if (long.TryParse(id, out var numId))
        {
            invoice = await _dbContext.CommercialInvoices.FindAsync(numId);
        }

        if (invoice == null)
        {
            invoice = await _dbContext.CommercialInvoices
                .FirstOrDefaultAsync(i => i.InvoiceNo.ToLower() == id.ToLower());
        }

        if (invoice == null)
        {
            return NotFound(new { error = new { code = "NOT_FOUND", message = "Không tìm thấy hóa đơn" } });
        }

        invoice.PaymentNoteJson = dto.PaymentNoteJson;
        invoice.UpdatedAt = DateTime.UtcNow;
        await _dbContext.SaveChangesAsync();

        return Ok(new { message = "Lưu ghi chú hóa đơn thành công", invoiceId = invoice.InvoiceId, paymentNoteJson = invoice.PaymentNoteJson });
    }

    public class UpdateInvoiceStatusDto
    {
        public string Status { get; set; } = null!;
    }

    [HttpPut("{id}/status")]
    public async Task<IActionResult> UpdateStatus(string id, [FromBody] UpdateInvoiceStatusDto dto)
    {
        CommercialInvoice? invoice = null;
        if (long.TryParse(id, out var numId))
        {
            invoice = await _dbContext.CommercialInvoices.FindAsync(numId);
        }

        if (invoice == null)
        {
            invoice = await _dbContext.CommercialInvoices
                .FirstOrDefaultAsync(i => i.InvoiceNo.ToLower() == id.ToLower());
        }

        if (invoice == null)
        {
            return NotFound(new { error = new { code = "NOT_FOUND", message = "Không tìm thấy hóa đơn" } });
        }

        invoice.Status = dto.Status;
        invoice.UpdatedAt = DateTime.UtcNow;

        // Cascade status to linked Sales Contract
        if (invoice.ContractId.HasValue)
        {
            var contract = await _dbContext.SalesContracts.FindAsync(invoice.ContractId.Value);
            if (contract != null)
            {
                contract.Status = dto.Status;
                contract.UpdatedAt = DateTime.UtcNow;
            }
        }
        if (!string.IsNullOrWhiteSpace(invoice.ContractNo))
        {
            var contracts = await _dbContext.SalesContracts
                .Where(c => c.ContractNo.ToLower() == invoice.ContractNo.ToLower())
                .ToListAsync();
            foreach (var c in contracts)
            {
                c.Status = dto.Status;
                c.UpdatedAt = DateTime.UtcNow;
            }
        }

        await _dbContext.SaveChangesAsync();
        return Ok(invoice);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(string id)
    {
        CommercialInvoice? invoice = null;
        if (long.TryParse(id, out var numId))
        {
            invoice = await _dbContext.CommercialInvoices.FindAsync(numId);
        }

        if (invoice == null)
        {
            invoice = await _dbContext.CommercialInvoices
                .FirstOrDefaultAsync(i => i.InvoiceNo.ToLower() == id.ToLower());
        }

        if (invoice == null)
        {
            return NotFound(new { error = new { code = "NOT_FOUND", message = "Không tìm thấy hóa đơn" } });
        }

        _dbContext.CommercialInvoices.Remove(invoice);
        await _dbContext.SaveChangesAsync();
        return NoContent();
    }
}
