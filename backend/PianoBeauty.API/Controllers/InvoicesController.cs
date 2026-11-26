using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/invoices")]
[Authorize]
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

        invoice.InvoiceNo = invoice.InvoiceNo.Trim();
        invoice.ContractNo = invoice.ContractNo?.Trim();
        var invoiceNo = invoice.InvoiceNo.ToLower();
        var contractNo = invoice.ContractNo?.ToLower();
        var existing = await _dbContext.CommercialInvoices
            .FirstOrDefaultAsync(i => (invoice.InvoiceId > 0 && i.InvoiceId == invoice.InvoiceId)
                || (i.InvoiceNo.Trim().ToLower() == invoiceNo
                    && (i.ContractNo == null ? contractNo == null : i.ContractNo.Trim().ToLower() == contractNo)));

        // A fresh import replaces the cancelled invoice for this contract,
        // including legacy records whose invoice number differs.
        if (existing == null && !string.IsNullOrWhiteSpace(contractNo))
        {
            existing = await _dbContext.CommercialInvoices
                .Where(i => i.ContractNo != null && i.ContractNo.Trim().ToLower() == contractNo
                    && i.Status.ToLower() == "cancelled")
                .OrderByDescending(i => i.UpdatedAt)
                .FirstOrDefaultAsync();
        }

        if (existing != null)
        {
            if (string.Equals(existing.Status, "Cancelled", StringComparison.OrdinalIgnoreCase)
                && string.Equals(invoice.Status, "PendingConfirmation", StringComparison.OrdinalIgnoreCase))
            {
                existing.PaymentNoteJson = null;
                existing.FinalTotalAmount = null;
                existing.ShortageResolution = null;
                existing.ShortageDeductedAmount = null;
                existing.ExchangeRate = null;
                existing.ReceivingRecordId = null;
                existing.ReceivingCode = null;
                existing.ReceivingRecordJson = null;
                existing.CompensationStatus = null;
                existing.CompensationNote = null;
            }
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
            if (invoice.FinalTotalAmount.HasValue) existing.FinalTotalAmount = invoice.FinalTotalAmount;
            if (!string.IsNullOrWhiteSpace(invoice.ShortageResolution)) existing.ShortageResolution = invoice.ShortageResolution;
            if (invoice.ShortageDeductedAmount.HasValue) existing.ShortageDeductedAmount = invoice.ShortageDeductedAmount;
            if (invoice.ExchangeRate.HasValue) existing.ExchangeRate = invoice.ExchangeRate;
            if (invoice.ReceivingRecordId.HasValue) existing.ReceivingRecordId = invoice.ReceivingRecordId;
            if (!string.IsNullOrWhiteSpace(invoice.ReceivingCode)) existing.ReceivingCode = invoice.ReceivingCode;
            if (!string.IsNullOrWhiteSpace(invoice.CompensationStatus)) existing.CompensationStatus = invoice.CompensationStatus;
            if (invoice.CompensationNote != null) existing.CompensationNote = invoice.CompensationNote;
            if (invoice.ReceivingRecordJson != null) existing.ReceivingRecordJson = invoice.ReceivingRecordJson;
            existing.UpdatedAt = DateTime.UtcNow;

            await _dbContext.SaveChangesAsync();
            return Ok(existing);
        }
        else
        {
            invoice.CreatedAt = DateTime.UtcNow;
            invoice.UpdatedAt = DateTime.UtcNow;
            if (string.IsNullOrWhiteSpace(invoice.Status)) invoice.Status = "PendingConfirmation";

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

    public class UpdateInvoiceDto
    {
        public string? Status { get; set; }
        public decimal? FinalTotalAmount { get; set; }
        public string? ShortageResolution { get; set; }
        public decimal? ShortageDeductedAmount { get; set; }
        public decimal? ExchangeRate { get; set; }
        public long? ReceivingRecordId { get; set; }
        public string? ReceivingCode { get; set; }
        public string? CompensationStatus { get; set; }
        public string? CompensationNote { get; set; }
        public string? ReceivingRecordJson { get; set; }
        public string? PaymentNoteJson { get; set; }
        public string? ContractStatus { get; set; }
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateInvoice(string id, [FromBody] UpdateInvoiceDto dto)
    {
        var invoice = await FindInvoiceAsync(id);
        if (invoice == null)
        {
            return NotFound(new { error = new { code = "NOT_FOUND", message = "Không tìm thấy hóa đơn" } });
        }

        if (string.Equals(invoice.Status, "Cancelled", StringComparison.OrdinalIgnoreCase)
            && ((!string.IsNullOrWhiteSpace(dto.Status) && !string.Equals(dto.Status, "Cancelled", StringComparison.OrdinalIgnoreCase))
                || (!string.IsNullOrWhiteSpace(dto.ContractStatus) && !string.Equals(dto.ContractStatus, "Cancelled", StringComparison.OrdinalIgnoreCase))))
        {
            return Conflict(new { error = new { code = "INVOICE_REIMPORT_REQUIRED", message = "Invoice đã bị hủy. Vui lòng import lại Invoice để đối chiếu." } });
        }
        if (!string.IsNullOrWhiteSpace(dto.Status)) invoice.Status = dto.Status;
        if (dto.FinalTotalAmount.HasValue) invoice.FinalTotalAmount = dto.FinalTotalAmount.Value;
        if (dto.ShortageResolution != null) invoice.ShortageResolution = dto.ShortageResolution;
        if (dto.ShortageDeductedAmount.HasValue) invoice.ShortageDeductedAmount = dto.ShortageDeductedAmount.Value;
        if (dto.ExchangeRate.HasValue) invoice.ExchangeRate = dto.ExchangeRate.Value;
        if (dto.ReceivingRecordId.HasValue) invoice.ReceivingRecordId = dto.ReceivingRecordId.Value;
        if (!string.IsNullOrWhiteSpace(dto.ReceivingCode)) invoice.ReceivingCode = dto.ReceivingCode;
        if (dto.CompensationStatus != null) invoice.CompensationStatus = dto.CompensationStatus;
        if (dto.CompensationNote != null) invoice.CompensationNote = dto.CompensationNote;
        if (dto.ReceivingRecordJson != null) invoice.ReceivingRecordJson = dto.ReceivingRecordJson;
        if (dto.PaymentNoteJson != null) invoice.PaymentNoteJson = dto.PaymentNoteJson;
        invoice.UpdatedAt = DateTime.UtcNow;

        var contractStatus = !string.IsNullOrWhiteSpace(dto.ContractStatus) ? dto.ContractStatus : (dto.Status == "WaitingDelivery" ? "InvoiceConfirmed" : dto.Status);
        if (!string.IsNullOrWhiteSpace(contractStatus))
        {
            if (invoice.ContractId.HasValue)
            {
                var contract = await _dbContext.SalesContracts.FindAsync(invoice.ContractId.Value);
                if (contract != null)
                {
                    contract.Status = contractStatus;
                    contract.UpdatedAt = DateTime.UtcNow;
                }
            }
            if (!invoice.ContractId.HasValue && !string.IsNullOrWhiteSpace(invoice.ContractNo))
            {
                var contract = await _dbContext.SalesContracts
                    .Where(c => c.ContractNo.ToLower() == invoice.ContractNo.ToLower())
                    .OrderBy(c => c.Status.ToLower() == "cancelled" ? 1 : 0)
                    .ThenByDescending(c => c.CreatedAt)
                    .FirstOrDefaultAsync();
                if (contract != null)
                {
                    contract.Status = contractStatus;
                    contract.UpdatedAt = DateTime.UtcNow;
                }
            }
        }

        if (!string.IsNullOrWhiteSpace(invoice.ReceivingCode))
        {
            try
            {
                var existingRec = await _dbContext.ReceivingRecords
                    .FirstOrDefaultAsync(r => r.ReceivingCode.ToLower() == invoice.ReceivingCode.ToLower());

                var sourceContract = invoice.ContractId.HasValue
                    ? await _dbContext.SalesContracts.FindAsync(invoice.ContractId.Value)
                    : await _dbContext.SalesContracts
                        .Where(c => invoice.ContractNo != null && c.ContractNo.ToLower() == invoice.ContractNo.ToLower())
                        .OrderBy(c => c.Status.ToLower() == "cancelled" ? 1 : 0)
                        .ThenByDescending(c => c.CreatedAt)
                        .FirstOrDefaultAsync();

                var supplierId = await _dbContext.Suppliers
                    .Where(s => invoice.SellerName != null &&
                                s.SupplierName.ToLower() == invoice.SellerName.ToLower())
                    .Select(s => (long?)s.SupplierId)
                    .FirstOrDefaultAsync();
                var portOfLoading = invoice.PortOfLoading ?? sourceContract?.PortOfLoading;
                var portOfDischarge = invoice.PortOfDischarge ?? sourceContract?.PortOfDischarge;
                var containerName = sourceContract?.ContainerInfo;

                if (existingRec == null)
                {
                    // Phiếu nhập phát sinh từ hóa đơn thương mại được tạo qua
                    // ReceivingController (UC-57) với trạng thái "Draft" rồi đi qua
                    // luồng "Chờ xếp kho" → "Đang chuyển vào kho" → "Chờ xác nhận
                    // nhập kho" → "Hoàn tất". Ở đây chỉ tạo bản ghi dự phòng khi
                    // hóa đơn được gắn mã phiếu mà chưa có bản ghi nào; KHÔNG đặt
                    // "Completed" vì sẽ phá vỡ vòng đời xếp kho (UC-58A).
                    var newRec = new ReceivingRecord
                    {
                        ReceivingCode = invoice.ReceivingCode,
                        SupplierId = supplierId,
                        InvoiceNo = invoice.InvoiceNo,
                        ContractNo = invoice.ContractNo,
                        Notes = invoice.CompensationNote ?? $"Phiếu nhập kho cho hóa đơn {invoice.InvoiceNo}",
                        Status = "Draft",
                        CreatedBy = 1,
                        ReceivedDate = DateTime.UtcNow,
                        CreatedAt = DateTime.UtcNow,
                        UpdatedAt = DateTime.UtcNow,
                        CifTotal = invoice.FinalTotalAmount ?? invoice.TotalAmount,
                        PortOfLoading = portOfLoading,
                        PortOfDischarge = portOfDischarge,
                        ContainerName = containerName
                    };
                    await _dbContext.ReceivingRecords.AddAsync(newRec);
                }
                else
                {
                    // Không ghi đè Status của phiếu nhập đang chạy: vòng đời
                    // Draft → PendingPlacement → InTransitToWarehouse →
                    // AwaitingWarehouseConfirmation → Completed do nghiệp vụ quyết định.
                    existingRec.CifTotal = invoice.FinalTotalAmount ?? invoice.TotalAmount;
                    existingRec.SupplierId = supplierId ?? existingRec.SupplierId;
                    existingRec.PortOfLoading = portOfLoading ?? existingRec.PortOfLoading;
                    existingRec.PortOfDischarge = portOfDischarge ?? existingRec.PortOfDischarge;
                    existingRec.ContainerName = containerName ?? existingRec.ContainerName;
                    existingRec.UpdatedAt = DateTime.UtcNow;
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[InvoicesController] Warning syncing receiving record: {ex.Message}");
            }
        }

        await _dbContext.SaveChangesAsync();
        return Ok(invoice);
    }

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
        public string? ContractStatus { get; set; }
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

        if (string.Equals(invoice.Status, "Cancelled", StringComparison.OrdinalIgnoreCase)
            && !string.Equals(dto.Status, "Cancelled", StringComparison.OrdinalIgnoreCase))
        {
            return Conflict(new { error = new { code = "INVOICE_REIMPORT_REQUIRED", message = "Invoice đã bị hủy. Vui lòng import lại Invoice để đối chiếu." } });
        }
        invoice.Status = dto.Status;
        invoice.UpdatedAt = DateTime.UtcNow;

        // Cascade status to linked Sales Contract
        var contractStatus = !string.IsNullOrWhiteSpace(dto.ContractStatus) ? dto.ContractStatus : (dto.Status == "WaitingDelivery" ? "InvoiceConfirmed" : dto.Status);
        if (invoice.ContractId.HasValue)
        {
            var contract = await _dbContext.SalesContracts.FindAsync(invoice.ContractId.Value);
            if (contract != null)
            {
                contract.Status = contractStatus;
                contract.UpdatedAt = DateTime.UtcNow;
            }
        }
        if (!invoice.ContractId.HasValue && !string.IsNullOrWhiteSpace(invoice.ContractNo))
        {
            var contract = await _dbContext.SalesContracts
                .Where(c => c.ContractNo.ToLower() == invoice.ContractNo.ToLower())
                .OrderBy(c => c.Status.ToLower() == "cancelled" ? 1 : 0)
                .ThenByDescending(c => c.CreatedAt)
                .FirstOrDefaultAsync();
            if (contract != null)
            {
                contract.Status = contractStatus;
                contract.UpdatedAt = DateTime.UtcNow;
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
