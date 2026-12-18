using System.Text.Json;
using PianoBeauty.Application.Features.SpareParts.DTOs;

namespace PianoBeauty.Application.Features.Receiving.DTOs;

public sealed record FinalizeInvoiceDto(
        string InvoiceNo,
            DateTime? ReceivedDate,
            string? Notes,
            string Resolution,
            decimal FinalTotalAmount,
        decimal ExchangeRate,
            decimal ShortageDeductedAmount,
            string? CompensationNote,
            int ExtraItemsCount,
        List<JsonElement> PendingCompensationItems,
            List<AddReceivingQuantityEntryDto> Instruments,
        List<CreateAccessoryDto> Accessories,
            List<CreateSparePartDto> SpareParts,
            List<int>? ReceivedInvoiceLineIndexes = null,
        List<string>? ExtraPianoSerials = null);

public sealed record CompletedReceiptDto(long ReceivingRecordId, string ReceivingCode, string Status);
