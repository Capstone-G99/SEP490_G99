using PianoBeauty.Domain.Entities;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IInvoiceReceiptRepository
{
    Task<ReceivingRecord?> GetReceiptAsync(long recordId, CancellationToken ct);
    Task<CommercialInvoice?> GetLinkedInvoiceAsync(long recordId, ReceivingRecord receipt, CancellationToken ct);
    Task<bool> HasPostedReceiptAsync(long recordId, CancellationToken ct);
    Task<List<ReceivingInstrument>> GetLinesAsync(long recordId, CancellationToken ct);
    Task<int> CountEnteredAsync(long recordId, CancellationToken ct);
    Task<List<Accessory>> GetReferencedAccessoriesAsync(string reference, CancellationToken ct);
    Task<List<SparePart>> GetReferencedPartsAsync(string reference, CancellationToken ct);
    Task<CommercialInvoice?> GetInvoiceAsync(string invoiceNo, CancellationToken ct);
    Task<ReceivingRecord?> FindExistingReceiptAsync(CommercialInvoice invoice, CancellationToken ct);
    Task<Dictionary<long, WarehouseLocation>> GetLocationsAsync(long?[] locationIds, bool activeOnly, CancellationToken ct);
    Task<List<Accessory>> GetAccessoriesAsync(long?[] locationIds, CancellationToken ct);
    void AddAccessory(Accessory accessory);
    Task<SalesContract?> FindContractAsync(CommercialInvoice invoice, CancellationToken ct);
    Task<List<ReceivingInstrument>> GetReceivedPianosAsync(long recordId, CancellationToken ct);
    Task SaveAsync(CancellationToken ct);
    Task<Result<CompletedReceiptDto>> ExecuteAsync(Func<Task<Result<CompletedReceiptDto>>> operation, CancellationToken ct);
}
