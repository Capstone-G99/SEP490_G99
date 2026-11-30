using System;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/sales-contracts")]
[Authorize]
[PermissionAuthorize(PermissionCodes.SalesContractRead)]
public class SalesContractsController : ControllerBase
{
    private readonly PianoBeautyDbContext _dbContext;
    private readonly IWebHostEnvironment _environment;

    public SalesContractsController(PianoBeautyDbContext dbContext, IWebHostEnvironment environment)
    {
        _dbContext = dbContext;
        _environment = environment;
    }

    private async Task<SalesContract?> FindContractAsync(string id)
    {
        if (long.TryParse(id, out var numericId))
        {
            var byId = await _dbContext.SalesContracts.FindAsync(numericId);
            if (byId != null) return byId;
        }

        return await _dbContext.SalesContracts
            .Where(c => c.ContractNo.ToLower() == id.ToLower())
            .OrderBy(c => c.Status.ToLower() == "cancelled" ? 1 : 0)
            .ThenByDescending(c => c.CreatedAt)
            .FirstOrDefaultAsync();
    }

    private string GetOriginalPdfPath(long contractId, bool createDirectory = false)
    {
        var directory = Path.Combine(_environment.ContentRootPath, "App_Data", "sales-contract-pdfs");
        if (createDirectory) Directory.CreateDirectory(directory);
        return Path.Combine(directory, $"{contractId}.pdf");
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var contracts = await _dbContext.SalesContracts
            .OrderByDescending(c => c.CreatedAt)
            .ToListAsync();
        return Ok(contracts);
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetById(string id)
    {
        SalesContract? contract = null;
        if (long.TryParse(id, out var numId))
        {
            contract = await _dbContext.SalesContracts.FindAsync(numId);
        }

        if (contract == null)
        {
            contract = await _dbContext.SalesContracts
                .Where(c => c.ContractNo.ToLower() == id.ToLower())
                .OrderBy(c => c.Status.ToLower() == "cancelled" ? 1 : 0)
                .ThenByDescending(c => c.CreatedAt)
                .FirstOrDefaultAsync();
        }

        if (contract == null)
        {
            return NotFound(new { error = new { code = "NOT_FOUND", message = "Không tìm thấy hợp đồng" } });
        }

        return Ok(contract);
    }

    [HttpPost("{id}/original-pdf")]
    [PermissionAuthorize(PermissionCodes.SalesContractManage)]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(50 * 1024 * 1024)]
    public async Task<IActionResult> UploadOriginalPdf(string id, IFormFile file)
    {
        var contract = await FindContractAsync(id);
        if (contract == null)
        {
            return NotFound(new { error = new { code = "NOT_FOUND", message = "Không tìm thấy hợp đồng" } });
        }

        if (file == null || file.Length == 0)
        {
            return BadRequest(new { error = new { code = "EMPTY_FILE", message = "File PDF không được để trống" } });
        }

        if (!string.Equals(Path.GetExtension(file.FileName), ".pdf", StringComparison.OrdinalIgnoreCase)
            && !string.Equals(file.ContentType, "application/pdf", StringComparison.OrdinalIgnoreCase))
        {
            return BadRequest(new { error = new { code = "INVALID_FILE_TYPE", message = "Chỉ chấp nhận file PDF" } });
        }

        await using var buffer = new MemoryStream((int)Math.Min(file.Length, int.MaxValue));
        await file.CopyToAsync(buffer);
        var content = buffer.ToArray();
        if (content.Length < 5 || content[0] != (byte)'%' || content[1] != (byte)'P'
            || content[2] != (byte)'D' || content[3] != (byte)'F' || content[4] != (byte)'-')
        {
            return BadRequest(new { error = new { code = "INVALID_PDF", message = "Ná»™i dung file khÃ´ng pháº£i PDF há»£p lá»‡" } });
        }

        var stored = await _dbContext.SalesContractOriginalPdfs.FindAsync(contract.ContractId);
        if (stored == null)
        {
            stored = new SalesContractOriginalPdf { ContractId = contract.ContractId };
            _dbContext.SalesContractOriginalPdfs.Add(stored);
        }
        stored.FileName = Path.GetFileName(file.FileName ?? $"{contract.ContractNo}.pdf");
        stored.ContentType = "application/pdf";
        stored.Content = content;
        stored.UpdatedAt = DateTime.UtcNow;
        await _dbContext.SaveChangesAsync();

        return Ok(new
        {
            contract.ContractId,
            contract.ContractNo,
            fileName = Path.GetFileName(file.FileName),
            size = file.Length
        });
    }

    [HttpGet("{id}/original-pdf")]
    public async Task<IActionResult> DownloadOriginalPdf(string id)
    {
        var contract = await FindContractAsync(id);
        if (contract == null)
        {
            return NotFound(new { error = new { code = "NOT_FOUND", message = "Không tìm thấy hợp đồng" } });
        }

        var stored = await _dbContext.SalesContractOriginalPdfs.AsNoTracking()
            .SingleOrDefaultAsync(item => item.ContractId == contract.ContractId);
        if (stored != null)
        {
            return File(stored.Content, stored.ContentType, stored.FileName, enableRangeProcessing: true);
        }

        // Compatibility for files uploaded before durable database storage was added.
        var filePath = GetOriginalPdfPath(contract.ContractId);
        if (!System.IO.File.Exists(filePath))
        {
            return NotFound(new { error = new { code = "ORIGINAL_PDF_NOT_FOUND", message = "Hợp đồng chưa có file PDF gốc" } });
        }

        return PhysicalFile(filePath, "application/pdf", $"{contract.ContractNo}.pdf", enableRangeProcessing: true);
    }

    private async Task EnsureSupplierExistsAsync(string? sellerName, string? sellerPhone, string? sellerAddress)
    {
        if (string.IsNullOrWhiteSpace(sellerName)) return;

        var trimmedName = sellerName.Trim();
        var exists = await _dbContext.Suppliers
            .AnyAsync(s => s.SupplierName.ToLower() == trimmedName.ToLower());

        if (!exists)
        {
            var cleanLetters = new string(trimmedName
                .Where(c => char.IsLetterOrDigit(c) || char.IsWhiteSpace(c))
                .ToArray())
                .Split(' ', StringSplitOptions.RemoveEmptyEntries);

            string codePart = cleanLetters.Length >= 2
                ? string.Concat(cleanLetters.Select(w => w[0])).ToUpper()
                : (cleanLetters.Length == 1 ? cleanLetters[0].Substring(0, Math.Min(6, cleanLetters[0].Length)).ToUpper() : "SUP");

            string baseCode = $"NCC-{codePart}";
            string finalCode = baseCode;
            int counter = 1;
            while (await _dbContext.Suppliers.AnyAsync(s => s.SupplierCode == finalCode))
            {
                finalCode = $"{baseCode}-{counter++}";
            }

            var newSupplier = new Supplier
            {
                SupplierCode = finalCode,
                SupplierName = trimmedName,
                Phone = !string.IsNullOrWhiteSpace(sellerPhone) ? (sellerPhone.Length > 30 ? sellerPhone.Substring(0, 30) : sellerPhone) : null,
                Address = !string.IsNullOrWhiteSpace(sellerAddress) ? (sellerAddress.Length > 500 ? sellerAddress.Substring(0, 500) : sellerAddress) : null,
                Status = "Active",
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };

            await _dbContext.Suppliers.AddAsync(newSupplier);
            await _dbContext.SaveChangesAsync();
        }
    }

    [HttpPost]
    [PermissionAuthorize(PermissionCodes.SalesContractManage)]
    public async Task<IActionResult> Save([FromBody] SalesContract contract)
    {
        if (string.IsNullOrWhiteSpace(contract.ContractNo))
        {
            return BadRequest(new { error = new { code = "INVALID_CONTRACT_NO", message = "Mã số hợp đồng không được để trống" } });
        }

        // Tự động lưu nhà cung cấp vào hệ thống nếu chưa tồn tại
        await EnsureSupplierExistsAsync(contract.SellerName, contract.SellerPhone, contract.SellerAddress);

        SalesContract? existing;
        if (contract.ContractId > 0)
        {
            existing = await _dbContext.SalesContracts.FindAsync(contract.ContractId);
        }
        else
        {
            // A cancelled contract is immutable history. Re-importing the same
            // contract number starts a new lifecycle instead of overwriting it.
            existing = await _dbContext.SalesContracts
                .Where(c => c.ContractNo.ToLower() == contract.ContractNo.ToLower()
                    && c.Status.ToLower() != "cancelled")
                .OrderByDescending(c => c.CreatedAt)
                .FirstOrDefaultAsync();
        }

        if (existing != null)
        {
            existing.ContractDate = contract.ContractDate;
            existing.SellerName = contract.SellerName;
            existing.SellerAddress = contract.SellerAddress;
            existing.SellerPhone = contract.SellerPhone;
            existing.SellerFax = contract.SellerFax;
            existing.BuyerName = contract.BuyerName;
            existing.BuyerAddress = contract.BuyerAddress;
            existing.BuyerPhone = contract.BuyerPhone;
            existing.BuyerTaxCode = contract.BuyerTaxCode;
            existing.PortOfLoading = contract.PortOfLoading;
            existing.PortOfDischarge = contract.PortOfDischarge;
            existing.TermsOfPayment = contract.TermsOfPayment;
            existing.DateOfShipment = contract.DateOfShipment;
            existing.TotalUnits = contract.TotalUnits;
            existing.TotalAmount = contract.TotalAmount;
            existing.Currency = contract.Currency ?? "JPY";
            existing.ContainerInfo = contract.ContainerInfo;
            if (!string.IsNullOrWhiteSpace(contract.Status)) existing.Status = contract.Status;
            existing.ShortageNotes = contract.ShortageNotes;
            existing.BankDetails = contract.BankDetails;
            existing.ItemsJson = contract.ItemsJson;
            existing.UpdatedAt = DateTime.UtcNow;

            await _dbContext.SaveChangesAsync();
            return Ok(existing);
        }
        else
        {
            contract.CreatedAt = DateTime.UtcNow;
            contract.UpdatedAt = DateTime.UtcNow;
            if (string.IsNullOrWhiteSpace(contract.Status)) contract.Status = "Confirmed";

            await _dbContext.SalesContracts.AddAsync(contract);
            await _dbContext.SaveChangesAsync();
            return CreatedAtAction(nameof(GetById), new { id = contract.ContractId }, contract);
        }
    }

    [HttpPut("{id}/status")]
    [PermissionAuthorize(PermissionCodes.SalesContractManage)]
    public async Task<IActionResult> UpdateStatus(string id, [FromBody] StatusUpdateRequest request)
    {
        SalesContract? contract = null;
        if (long.TryParse(id, out var numId))
        {
            contract = await _dbContext.SalesContracts.FindAsync(numId);
        }

        if (contract == null)
        {
            contract = await _dbContext.SalesContracts
                .Where(c => c.ContractNo.ToLower() == id.ToLower())
                .OrderBy(c => c.Status.ToLower() == "cancelled" ? 1 : 0)
                .ThenByDescending(c => c.CreatedAt)
                .FirstOrDefaultAsync();
        }

        if (contract == null)
        {
            return NotFound(new { error = new { code = "NOT_FOUND", message = "Không tìm thấy hợp đồng" } });
        }

        contract.Status = request.Status;
        if (!string.IsNullOrEmpty(request.ShortageNotes))
        {
            contract.ShortageNotes = request.ShortageNotes;
        }
        if (request.TotalAmount.HasValue && request.TotalAmount.Value > 0)
        {
            contract.TotalAmount = request.TotalAmount.Value;
        }
        if (request.TotalUnits.HasValue && request.TotalUnits.Value > 0)
        {
            contract.TotalUnits = request.TotalUnits.Value;
        }
        contract.UpdatedAt = DateTime.UtcNow;

        await _dbContext.SaveChangesAsync();
        return Ok(contract);
    }

    /// <summary>
    /// Temporary development helper: clears the three inbound workflow tabs
    /// (Sales Contracts, Commercial Invoices and Receiving Records).
    ///
    /// QUAN TRỌNG — phải xoá CẢ đàn đã materialize + ledger kèm theo.
    /// Trước đây endpoint chỉ xoá <c>receivingrecords</c>, khiến:
    ///   - <c>instruments</c> đã materialize (đàn vào kho) bị mồ côi, và
    ///   - <c>inventorytransactions</c> (ledger, FK <c>RESTRICT</c> → instruments)
    ///     cũng mồ côi.
    /// Hệ quả: lần tạo phiếu nhập kho lại từ cùng Commercial Invoice sẽ bị
    /// trả <c>409 Conflict</c> ("Số serial '...' đã tồn tại trong kho hàng")
    /// vì serial của đàn cũ vẫn còn trong bảng <c>instruments</c>.
    /// </summary>
    [HttpDelete("test-data/workflow")]
    [PermissionAuthorize(PermissionCodes.SalesContractManage)]
    public async Task<IActionResult> ClearWorkflowTestData()
    {
        var strategy = _dbContext.Database.CreateExecutionStrategy();
        var deletionCounts = await strategy.ExecuteAsync(async () =>
        {
            await using var transaction = await _dbContext.Database.BeginTransactionAsync();

            var detachedReturns = await _dbContext.DispatchOrders
                .Where(order => order.ReturnReceivingRecordId != null)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(order => order.ReturnReceivingRecordId, (long?)null));
            // Dọn đàn đã materialize + ledger TRƯỚC khi xoá phiếu nhập.
            // Đàn được nhận diện qua ledger "Receipt" trỏ về ReceivingRecord,
            // nên phải gom danh sách id trước rồi xoá theo thứ tự (FK RESTRICT).
            var receivingRecordIds = await _dbContext.ReceivingRecords
                .Select(record => record.ReceivingRecordId)
                .ToListAsync();

            var materialisedInstrumentIds = await _dbContext.InventoryTransactions
                .Where(tx => tx.ReferenceType == "ReceivingRecord"
                             && tx.ReferenceId != null
                             && receivingRecordIds.Contains(tx.ReferenceId.Value))
                .Select(tx => tx.InstrumentId)
                .Where(id => id != null)
                .Distinct()
                .ToListAsync();

            // Ledger trỏ về đàn đã materialize (FK Instruments → RESTRICT).
            var deletedTransactions = await _dbContext.InventoryTransactions
                .Where(tx => tx.ReferenceType == "ReceivingRecord"
                             && tx.ReferenceId != null
                             && receivingRecordIds.Contains(tx.ReferenceId.Value))
                .ExecuteDeleteAsync();

            // Gỡ liên kết vật lý trước (FK ReceivingInstruments → Instruments RESTRICT).
            await _dbContext.ReceivingInstruments
                .Where(line => line.MaterialisedInstrumentId != null
                               && materialisedInstrumentIds.Contains(line.MaterialisedInstrumentId.Value))
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(line => line.MaterialisedInstrumentId, (long?)null));

            var deletedInstruments = await _dbContext.Instruments
                .Where(instrument => materialisedInstrumentIds.Contains(instrument.InstrumentId))
                .ExecuteDeleteAsync();

            var deletedReceivings = await _dbContext.ReceivingRecords.ExecuteDeleteAsync();
            var deletedInvoices = await _dbContext.CommercialInvoices.ExecuteDeleteAsync();
            var deletedContracts = await _dbContext.SalesContracts.ExecuteDeleteAsync();

            await transaction.CommitAsync();
            return (deletedContracts, deletedInvoices, deletedReceivings,
                    detachedReturns, deletedInstruments, deletedTransactions);
        });

        var pdfDirectory = Path.Combine(_environment.ContentRootPath, "App_Data", "sales-contract-pdfs");
        var deletedPdfFiles = 0;
        if (Directory.Exists(pdfDirectory))
        {
            foreach (var filePath in Directory.EnumerateFiles(pdfDirectory, "*.pdf", SearchOption.TopDirectoryOnly))
            {
                System.IO.File.Delete(filePath);
                deletedPdfFiles++;
            }
        }

        return Ok(new
        {
            deletionCounts.deletedContracts,
            deletionCounts.deletedInvoices,
            deletionCounts.deletedReceivings,
            deletionCounts.detachedReturns,
            deletionCounts.deletedInstruments,
            deletionCounts.deletedTransactions,
            deletedPdfFiles
        });
    }

    [HttpDelete("{id}")]
    [PermissionAuthorize(PermissionCodes.SalesContractManage)]
    public async Task<IActionResult> Delete(string id)
    {
        SalesContract? contract = null;
        if (long.TryParse(id, out var numId))
        {
            contract = await _dbContext.SalesContracts.FindAsync(numId);
        }

        if (contract == null)
        {
            contract = await _dbContext.SalesContracts
                .FirstOrDefaultAsync(c => c.ContractNo.ToLower() == id.ToLower());
        }

        if (contract == null)
        {
            return NotFound(new { error = new { code = "NOT_FOUND", message = "Không tìm thấy hợp đồng" } });
        }

        _dbContext.SalesContracts.Remove(contract);
        await _dbContext.SaveChangesAsync();
        return NoContent();
    }
}

public class StatusUpdateRequest
{
    public string Status { get; set; } = "Confirmed";
    public string? ShortageNotes { get; set; }
    public decimal? TotalAmount { get; set; }
    public int? TotalUnits { get; set; }
}
