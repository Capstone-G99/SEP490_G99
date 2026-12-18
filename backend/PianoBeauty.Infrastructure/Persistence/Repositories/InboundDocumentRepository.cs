using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Application.Common.Interfaces;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class InboundDocumentRepository(PianoBeautyDbContext db) : IInboundDocumentRepository
{
    public async Task<SalesContract?> FindContractAsync(string id, CancellationToken ct)
    {
        if (long.TryParse(id, out var numericId))
        {
            var byId = await db.SalesContracts.FindAsync([numericId], ct);
            if (byId != null)
            {
                return byId;
            }
        }

        return await db.SalesContracts
            .Where(c => c.ContractNo.ToLower() == id.ToLower())
            .OrderBy(c => c.Status.ToLower() == "cancelled" ? 1 : 0)
            .ThenByDescending(c => c.CreatedAt)
            .FirstOrDefaultAsync(ct);
    }

    public async Task<CommercialInvoice?> FindInvoiceAsync(string id, CancellationToken ct)
    {
        if (long.TryParse(id, out var numericId))
        {
            var byId = await db.CommercialInvoices.FindAsync([numericId], ct);
            if (byId != null)
            {
                return byId;
            }
        }
        return await db.CommercialInvoices.FirstOrDefaultAsync(i => i.InvoiceNo.ToLower() == id.ToLower(), ct);
    }

    public Task<bool> SupplierExistsAsync(string name, CancellationToken ct)
    {
        return db.Suppliers.AnyAsync(s => s.SupplierName.ToLower() == name.ToLower(), ct);
    }

    public Task<bool> SupplierCodeExistsAsync(string code, CancellationToken ct)
    {
        return db.Suppliers.AnyAsync(s => s.SupplierCode == code, ct);
    }

    public void AddSupplier(Supplier supplier)
    {
        db.Suppliers.Add(supplier);
    }

    public async Task<SalesContract?> FindContractForSaveAsync(SalesContract contract, CancellationToken ct)
    {
        SalesContract? existing;
        if (contract.ContractId > 0)
        {
            existing = await db.SalesContracts.FindAsync([contract.ContractId], ct);
        }
        else
        {
            // A cancelled contract is immutable history. Re-importing the same
            // contract number starts a new lifecycle instead of overwriting it.
            existing = await db.SalesContracts
                .Where(c => c.ContractNo.ToLower() == contract.ContractNo.ToLower()
                    && c.Status.ToLower() != "cancelled")
                .OrderByDescending(c => c.CreatedAt)
                .FirstOrDefaultAsync(ct);
        }

        return existing;
    }

    public void AddContract(SalesContract contract)
    {
        db.SalesContracts.Add(contract);
    }

    public async Task<CommercialInvoice?> FindInvoiceForImportAsync(CommercialInvoice invoice, CancellationToken ct)
    {
        var invoiceNo = invoice.InvoiceNo.ToLower();
        var contractNo = invoice.ContractNo?.ToLower();
        var existing = await db.CommercialInvoices
            .FirstOrDefaultAsync(i => (invoice.InvoiceId > 0 && i.InvoiceId == invoice.InvoiceId)
                || (i.InvoiceNo.Trim().ToLower() == invoiceNo
                    && (i.ContractNo == null ? contractNo == null : i.ContractNo.Trim().ToLower() == contractNo)), ct);

        // A fresh import replaces the cancelled invoice for this contract,
        // including legacy records whose invoice number differs.
        if (existing == null && !string.IsNullOrWhiteSpace(contractNo))
        {
            existing = await db.CommercialInvoices
                .Where(i => i.ContractNo != null && i.ContractNo.Trim().ToLower() == contractNo
                    && i.Status.ToLower() == "cancelled")
                .OrderByDescending(i => i.UpdatedAt)
                .FirstOrDefaultAsync(ct);
        }

        return existing;
    }

    public void AddInvoice(CommercialInvoice invoice)
    {
        db.CommercialInvoices.Add(invoice);
    }

    public async Task<SalesContract?> GetContractByIdAsync(long id, CancellationToken ct)
    {
        return await db.SalesContracts.FindAsync([id], ct);
    }

    public Task<SalesContract?> GetContractByNumberAsync(string? number, CancellationToken ct)
    {
        return db.SalesContracts
            .Where(c => number != null && c.ContractNo.ToLower() == number.ToLower())
            .OrderBy(c => c.Status.ToLower() == "cancelled" ? 1 : 0)
                .ThenByDescending(c => c.CreatedAt)
                .FirstOrDefaultAsync(ct);
    }

    public Task SaveAsync(CancellationToken ct)
    {
        return db.SaveChangesAsync(ct);
    }

    public Task<CommercialInvoice?> GetReceiptInvoiceAsync(string invoiceNo, long recordId, CancellationToken ct)
    {
        return db.CommercialInvoices
            .AsNoTracking()
            .FirstOrDefaultAsync(i => i.InvoiceNo == invoiceNo && i.ReceivingRecordId == recordId, ct);
    }

    public async Task StorePdfAsync(SalesContractOriginalPdf pdf, CancellationToken ct)
    {
        var stored = await db.SalesContractOriginalPdfs.FindAsync([pdf.ContractId], ct);
        if (stored == null)
        {
            db.SalesContractOriginalPdfs.Add(pdf);
        }
        else
        {
            db.Entry(stored).CurrentValues.SetValues(pdf);
        }

        await db.SaveChangesAsync(ct);
    }

    public Task<List<SalesContract>> ListContractsAsync(CancellationToken ct)
    {
        return db.SalesContracts
            .AsNoTracking()
            .OrderByDescending(c => c.CreatedAt)
            .ToListAsync(ct);
    }

    public Task<List<CommercialInvoice>> ListInvoicesAsync(string? contractNo, bool newestFirst, CancellationToken ct)
    {
        var query = db.CommercialInvoices.AsNoTracking();
        if (contractNo != null)
        {
            query = query.Where(i => i.ContractNo != null && i.ContractNo.ToLower() == contractNo.ToLower());
        }

        if (newestFirst)
        {
            query = query.OrderByDescending(i => i.CreatedAt);
        }

        return query.ToListAsync(ct);
    }

    public Task<SalesContractOriginalPdf?> GetOriginalPdfAsync(long contractId, CancellationToken ct)
    {
        return db.SalesContractOriginalPdfs
            .AsNoTracking()
            .SingleOrDefaultAsync(p => p.ContractId == contractId, ct);
    }

    public async Task<bool> DeleteContractAsync(string id, CancellationToken ct)
    {
        var contract = long.TryParse(id, out var key) ? await db.SalesContracts.FindAsync([key], ct) : null;
        contract ??= await db.SalesContracts.FirstOrDefaultAsync(c => c.ContractNo.ToLower() == id.ToLower(), ct);
        if (contract == null)
        {
            return false;
        }

        db.SalesContracts.Remove(contract);
        await db.SaveChangesAsync(ct);
        return true;
    }

    public void RemoveInvoice(CommercialInvoice invoice)
    {
        db.CommercialInvoices.Remove(invoice);
    }

    public Task<ReceivingRecord?> FindReceiptByCodeAsync(string code, CancellationToken ct)
    {
        return db.ReceivingRecords.FirstOrDefaultAsync(r => r.ReceivingCode.ToLower() == code.ToLower(), ct);
    }

    public Task<long?> FindSupplierIdAsync(string? name, CancellationToken ct)
    {
        return db.Suppliers
            .Where(s => name != null && s.SupplierName.ToLower() == name.ToLower())
                .Select(s => (long?)s.SupplierId)
                    .FirstOrDefaultAsync(ct);
    }

    public void AddReceipt(ReceivingRecord receipt)
    {
        db.ReceivingRecords.Add(receipt);
    }

    public async Task<(int deletedContracts, int deletedInvoices, int deletedReceivings, int detachedReturns, int deletedInstruments, int deletedTransactions)> ClearWorkflowAsync(CancellationToken ct)
    {
        var strategy = db.Database.CreateExecutionStrategy();
        return await strategy.ExecuteAsync(async () =>
        {
            await using var transaction = await db.Database.BeginTransactionAsync(ct);

            var detachedReturns = await db.DispatchOrders
                .Where(order => order.ReturnReceivingRecordId != null)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(order => order.ReturnReceivingRecordId, (long?)null));
            // Dọn đàn đã materialize + ledger TRƯỚC khi xoá phiếu nhập.
            // Đàn được nhận diện qua ledger "Receipt" trỏ về ReceivingRecord,
            // nên phải gom danh sách id trước rồi xoá theo thứ tự (FK RESTRICT).
            var receivingRecordIds = await db.ReceivingRecords
                .Select(record => record.ReceivingRecordId)
                .ToListAsync(ct);

            var materialisedInstrumentIds = await db.InventoryTransactions
                .Where(tx => tx.ReferenceType == "ReceivingRecord"
                             && tx.ReferenceId != null
                             && receivingRecordIds.Contains(tx.ReferenceId.Value))
                .Select(tx => tx.InstrumentId)
                .Distinct()
                .ToListAsync(ct);

            // Ledger trỏ về đàn đã materialize (FK Instruments → RESTRICT).
            var deletedTransactions = await db.InventoryTransactions
                .Where(tx => tx.ReferenceType == "ReceivingRecord"
                             && tx.ReferenceId != null
                             && receivingRecordIds.Contains(tx.ReferenceId.Value))
                .ExecuteDeleteAsync(ct);

            // Gỡ liên kết vật lý trước (FK ReceivingInstruments → Instruments RESTRICT).
            await db.ReceivingInstruments
                .Where(line => line.MaterialisedInstrumentId != null
                               && materialisedInstrumentIds.Contains(line.MaterialisedInstrumentId.Value))
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(line => line.MaterialisedInstrumentId, (long?)null));

            var deletedInstruments = await db.Instruments
                .Where(instrument => materialisedInstrumentIds.Contains(instrument.InstrumentId))
                .ExecuteDeleteAsync(ct);

            var deletedReceivings = await db.ReceivingRecords.ExecuteDeleteAsync(ct);
            var deletedInvoices = await db.CommercialInvoices.ExecuteDeleteAsync(ct);
            var deletedContracts = await db.SalesContracts.ExecuteDeleteAsync(ct);

            await transaction.CommitAsync(ct);
            return (deletedContracts, deletedInvoices, deletedReceivings,
                    detachedReturns, deletedInstruments, deletedTransactions);
        });
    }
}
