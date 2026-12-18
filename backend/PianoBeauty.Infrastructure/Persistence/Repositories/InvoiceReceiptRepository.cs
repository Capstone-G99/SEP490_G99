using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;
using System.Data;
using PianoBeauty.Domain;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class InvoiceReceiptRepository(PianoBeautyDbContext db) : IInvoiceReceiptRepository
{
    public Task<ReceivingRecord?> GetReceiptAsync(long recordId, CancellationToken ct)
    {
        return db.ReceivingRecords.SingleOrDefaultAsync(r => r.ReceivingRecordId == recordId, ct);
    }

    public Task<CommercialInvoice?> GetLinkedInvoiceAsync(long recordId, ReceivingRecord receipt, CancellationToken ct)
    {
        return db.CommercialInvoices.SingleOrDefaultAsync(i => i.ReceivingRecordId == recordId
                    && i.InvoiceNo == receipt.InvoiceNo && i.ReceivingCode == receipt.ReceivingCode, ct);
    }

    public Task<bool> HasPostedReceiptAsync(long recordId, CancellationToken ct)
    {
        return db.InventoryTransactions.AnyAsync(t => t.TransactionType == "Receipt"
                && t.ReferenceType == "ReceivingRecord" && t.ReferenceId == recordId, ct);
    }

    public Task<List<ReceivingInstrument>> GetLinesAsync(long recordId, CancellationToken ct)
    {
        return db.ReceivingInstruments
            .Where(i => i.ReceivingRecordId == recordId)
            .ToListAsync(ct);
    }

    public Task<int> CountEnteredAsync(long recordId, CancellationToken ct)
    {
        return db.ReceivingQuantityEntries
            .Where(e => e.ReceivingRecordId == recordId)
                    .SumAsync(e => e.Quantity, ct);
    }

    public Task<List<Accessory>> GetReferencedAccessoriesAsync(string reference, CancellationToken ct)
    {
        return db.Accessories
            .AsNoTracking()
                    .Where(a => a.Notes != null && a.Notes.StartsWith(reference + " |"))
                        .ToListAsync(ct);
    }

    public Task<List<SparePart>> GetReferencedPartsAsync(string reference, CancellationToken ct)
    {
        return db.SpareParts
            .AsNoTracking()
                    .Where(p => p.Description != null && (p.Description.StartsWith(reference + " |")
                        || p.Description.StartsWith(reference + ") |")))
                            .ToListAsync(ct);
    }

    public Task<CommercialInvoice?> GetInvoiceAsync(string invoiceNo, CancellationToken ct)
    {
        return db.CommercialInvoices.SingleOrDefaultAsync(i => i.InvoiceNo == invoiceNo, ct);
    }

    public Task<ReceivingRecord?> FindExistingReceiptAsync(CommercialInvoice invoice, CancellationToken ct)
    {
        return db.ReceivingRecords.FirstOrDefaultAsync(r => r.ReceivingRecordId == invoice.ReceivingRecordId
                        || (r.InvoiceNo == invoice.InvoiceNo && r.Status != ReceivingRecordStatus.Cancelled), ct);
    }

    public Task<Dictionary<long, WarehouseLocation>> GetLocationsAsync(long?[] locationIds, bool activeOnly, CancellationToken ct)
    {
        return db.WarehouseLocations
            .Where(l => (!activeOnly || l.IsActive) && locationIds.Contains(l.LocationId))
            .ToDictionaryAsync(l => l.LocationId, ct);
    }

    public Task<List<Accessory>> GetAccessoriesAsync(long?[] locationIds, CancellationToken ct)
    {
        return db.Accessories
            .Where(a => locationIds.Contains(a.LocationId))
            .OrderBy(a => a.AccessoryId)
            .ToListAsync(ct);
    }

    public void AddAccessory(Accessory accessory)
    {
        db.Accessories.Add(accessory);
    }

    public async Task<SalesContract?> FindContractAsync(CommercialInvoice invoice, CancellationToken ct)
    {
        var contract = invoice.ContractId is long contractId ? await db.SalesContracts.FindAsync([contractId], ct) : null;
        if (contract is null && !string.IsNullOrWhiteSpace(invoice.ContractNo))
        {
            var contractNo = invoice.ContractNo.Trim().ToLowerInvariant();
            contract = await db.SalesContracts
                .Where(c => c.ContractNo.ToLower() == contractNo)
                .OrderBy(c => c.Status.ToLower() == "cancelled" ? 1 : 0)
                .ThenByDescending(c => c.CreatedAt)
                .FirstOrDefaultAsync(ct);
        }
        return contract;
    }

    public Task<List<ReceivingInstrument>> GetReceivedPianosAsync(long recordId, CancellationToken ct)
    {
        return db.ReceivingInstruments
            .AsNoTracking()
            .Include(i => i.Model)
            .ThenInclude(m => m.Brand)
            .Include(i => i.InstrumentType)
                .Where(i => i.ReceivingRecordId == recordId && i.MaterialisedInstrumentId.HasValue)
            .OrderBy(i => i.ReceivingInstrumentId)
                .ToListAsync(ct);
    }

    public async Task SaveAsync(CancellationToken ct)
    {
        var newAccessories = db.ChangeTracker
            .Entries<Accessory>()
            .Where(entry => entry.State != EntityState.Deleted
                && entry.Entity.AccessoryCode.StartsWith(AccessoryCodeAllocator.TemporaryPrefix, StringComparison.Ordinal))
            .Select(entry => entry.Entity)
                .ToList();
        await db.SaveChangesAsync(ct);
        foreach (var accessory in newAccessories)
        {
            await AccessoryCodeAllocator.AssignAsync(db, accessory, ct);
            await db.SaveChangesAsync(ct);
        }
    }

    public async Task<Result<CompletedReceiptDto>> ExecuteAsync(Func<Task<Result<CompletedReceiptDto>>> operation, CancellationToken ct)
    {
        try
        {
            return await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
            {
                db.ChangeTracker.Clear();
                await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
                var result = await operation();
                if (result.IsSuccess)
                {
                    await transaction.CommitAsync(ct);
                }

                return result;
            });
        }

        catch (DbUpdateException)
        {
            return Result<CompletedReceiptDto>.Failure("Dữ liệu kho đã thay đổi trong lúc lưu. Vui lòng kiểm tra lại vị trí, serial và mã hàng.", 409);
        }
    }
}
