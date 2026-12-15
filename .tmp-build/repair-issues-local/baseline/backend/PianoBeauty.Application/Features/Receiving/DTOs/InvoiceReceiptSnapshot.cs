using System.Text.Json;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving.DTOs;

public static class InvoiceReceiptSnapshot
{
    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static bool IsInterruptedDeduction(string status, long? batchId, CommercialInvoice invoice)
        => status == ReceivingRecordStatus.Draft && batchId is null && invoice.Status == "AwaitingReceiving"
            && invoice.ShortageResolution == "deduct" && invoice.ShortageDeductedAmount is > 0
            && invoice.FinalTotalAmount is >= 0 && invoice.ExchangeRate is > 0
            && string.IsNullOrWhiteSpace(invoice.ReceivingRecordJson);
}
