using System;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/sales-contracts")]
[AllowAnonymous]
public class SalesContractsController : ControllerBase
{
    private readonly PianoBeautyDbContext _dbContext;

    public SalesContractsController(PianoBeautyDbContext dbContext)
    {
        _dbContext = dbContext;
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
                .FirstOrDefaultAsync(c => c.ContractNo.ToLower() == id.ToLower());
        }

        if (contract == null)
        {
            return NotFound(new { error = new { code = "NOT_FOUND", message = "Không tìm thấy hợp đồng" } });
        }

        return Ok(contract);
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
    public async Task<IActionResult> Save([FromBody] SalesContract contract)
    {
        if (string.IsNullOrWhiteSpace(contract.ContractNo))
        {
            return BadRequest(new { error = new { code = "INVALID_CONTRACT_NO", message = "Mã số hợp đồng không được để trống" } });
        }

        // Tự động lưu nhà cung cấp vào hệ thống nếu chưa tồn tại
        await EnsureSupplierExistsAsync(contract.SellerName, contract.SellerPhone, contract.SellerAddress);

        var existing = await _dbContext.SalesContracts
            .FirstOrDefaultAsync(c => c.ContractId == contract.ContractId || c.ContractNo.ToLower() == contract.ContractNo.ToLower());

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
                .FirstOrDefaultAsync(c => c.ContractNo.ToLower() == id.ToLower());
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
        contract.UpdatedAt = DateTime.UtcNow;

        await _dbContext.SaveChangesAsync();
        return Ok(contract);
    }

    [HttpDelete("{id}")]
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
}
