using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving;

internal sealed record InvoiceDeductionRecovery(
    SalesContract? Contract,
        List<ReceivingInstrument> Lines,
        List<Accessory> Accessories)
{
    internal static async Task<Result<InvoiceDeductionRecovery>> CheckAsync(
        IInvoiceReceiptRepository store,
            ReceivingRecord receipt,
            CommercialInvoice invoice,
            CancellationToken ct)
    {
        var recordId = receipt.ReceivingRecordId;
        if (!InvoiceReceiptSnapshot.IsInterruptedDeduction(receipt.Status, receipt.BatchId, invoice)
            || await store.HasPostedReceiptAsync(recordId, ct))
        {
            return Result<InvoiceDeductionRecovery>.Failure(
                        "Phiếu nhập không đủ điều kiện chốt lại khoản khấu trừ đã lưu.", 409);
        }

        var contract = await store.FindContractAsync(invoice, ct);
        if (contract?.Status is "Cancelled" or "Canceled")
        {
            return Result<InvoiceDeductionRecovery>.Failure("Sales Contract liên kết đã bị hủy.", 409);
        }

        var lines = await store.GetLinesAsync(recordId, ct);
        var enteredQuantity = await store.CountEnteredAsync(recordId, ct);
        var reference = $"Nhập kho từ phiếu {receipt.ReceivingCode} (Invoice: {invoice.InvoiceNo}";
        var accessories = await store.GetReferencedAccessoriesAsync(reference, ct);
        var parts = await store.GetReferencedPartsAsync(reference, ct);
        if (enteredQuantity != lines.Count || lines.Any(i => !i.LocationId.HasValue || i.MaterialisedInstrumentId.HasValue
                || i.InspectionResult != "Pending")
            || accessories.Any(a => a.StockQuantity <= 0 || a.CreatedAt < receipt.CreatedAt || a.UpdatedAt > receipt.UpdatedAt)
            || parts.Count > 0 || lines.Count + accessories.Count == 0)
        {
            return Result<InvoiceDeductionRecovery>.Failure(
                        "Dữ liệu thực nhận đã thay đổi hoặc chưa đầy đủ. Không thể tự động chốt lại phiếu.", 409);
        }

        return Result<InvoiceDeductionRecovery>.Success(new(contract, lines, accessories));
    }
}
