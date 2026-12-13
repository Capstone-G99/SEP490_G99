using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IInboundDocumentRepository
{
    Task<SalesContract?> FindContractAsync(string id, CancellationToken ct);
    Task<CommercialInvoice?> FindInvoiceAsync(string id, CancellationToken ct);
    Task<bool> SupplierExistsAsync(string name, CancellationToken ct);
    Task<bool> SupplierCodeExistsAsync(string code, CancellationToken ct);
    void AddSupplier(Supplier supplier);
    Task<SalesContract?> FindContractForSaveAsync(SalesContract contract, CancellationToken ct);
    /// <summary>Checks current non-cancelled invoice links before allowing a contract reimport to mutate agreement data.</summary>
    Task<bool> HasActiveContractInvoiceAsync(long contractId, string contractNo, CancellationToken ct);
    void AddContract(SalesContract contract);
    Task<CommercialInvoice?> FindInvoiceForImportAsync(CommercialInvoice invoice, CancellationToken ct);
    void AddInvoice(CommercialInvoice invoice);
    Task<SalesContract?> GetContractByIdAsync(long id, CancellationToken ct);
    Task<SalesContract?> GetContractByNumberAsync(string? number, CancellationToken ct);
    Task SaveAsync(CancellationToken ct);
    Task<CommercialInvoice?> GetReceiptInvoiceAsync(string invoiceNo, long recordId, CancellationToken ct);
    Task StorePdfAsync(SalesContractOriginalPdf pdf, CancellationToken ct);

    Task<List<SalesContract>> ListContractsAsync(CancellationToken ct);
    Task<List<CommercialInvoice>> ListInvoicesAsync(string? contractNo, bool newestFirst, CancellationToken ct);
    Task<SalesContractOriginalPdf?> GetOriginalPdfAsync(long contractId, CancellationToken ct);
    Task<bool> DeleteContractAsync(string id, CancellationToken ct);
    void RemoveInvoice(CommercialInvoice invoice);
    Task<ReceivingRecord?> FindReceiptByCodeAsync(string code, CancellationToken ct);
    Task<long?> FindSupplierIdAsync(string? name, CancellationToken ct);
    void AddReceipt(ReceivingRecord receipt);
    Task<(int deletedContracts, int deletedInvoices, int deletedReceivings, int detachedReturns, int deletedInstruments, int deletedTransactions)> ClearWorkflowAsync(CancellationToken ct);

}
