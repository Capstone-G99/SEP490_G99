using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.SparePartPurchases;

namespace PianoBeauty.Application.Common.Interfaces;

public interface ISparePartPurchasesRepository
{
    Task<OperationOutcome> ListAsync(CancellationToken ct, long? receiptId = null);
    Task<OperationOutcome> CountAsync(CancellationToken ct);
    Task<OperationOutcome> LotsAsync(CancellationToken ct);
    Task<OperationOutcome> ReceiveAsync(PurchaseInput input, CancellationToken ct);
}
