using System.Text.Json;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving.DTOs;

public static class InvoiceReceiptSnapshot
{
    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static bool IsInterruptedDeduction(string status, long? batchId, CommercialInvoice invoice)
    {
        return status == ReceivingRecordStatus.Draft && batchId is null && invoice.Status == "AwaitingReceiving"
                && invoice.ShortageResolution == "deduct" && invoice.ShortageDeductedAmount is > 0
                && invoice.FinalTotalAmount is >= 0 && invoice.ExchangeRate is > 0
                && string.IsNullOrWhiteSpace(invoice.ReceivingRecordJson);
    }

    public static IReadOnlyList<InvoiceReceivedItemDto>? ReadItems(string? snapshot)
    {
        if (string.IsNullOrWhiteSpace(snapshot))
        {
            return null;
        }

        try
        {
            using var document = JsonDocument.Parse(snapshot);
            return document.RootElement.ValueKind == JsonValueKind.Object
                && document.RootElement.TryGetProperty("items", out var items)
                && items.ValueKind == JsonValueKind.Array
                ? items.Deserialize<List<InvoiceReceivedItemDto>>(Json)
                : null;
        }
        catch (JsonException)
        {
            // A legacy snapshot can use a different shape; the base receipt is still readable.
            return null;
        }
    }
}
