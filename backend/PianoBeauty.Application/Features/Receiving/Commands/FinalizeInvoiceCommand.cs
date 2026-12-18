using FluentValidation;
using System.Text.Json;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Application.Features.SpareParts.Commands;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving.Commands;

public sealed record FinalizeInvoiceCommand(FinalizeInvoiceDto Input, bool CanReceiveSpareParts) : IRequest<Result<CompletedReceiptDto>>;
public sealed record RecoverInvoiceDeductionCommand(long RecordId) : IRequest<Result<CompletedReceiptDto>>;

public sealed class FinalizeInvoiceCommandValidator : AbstractValidator<FinalizeInvoiceCommand>
{
    public FinalizeInvoiceCommandValidator()
    {
        ClassLevelCascadeMode = CascadeMode.Stop;
        RuleFor(r => r.Input).Must(i => i.Resolution is "full" or "deduct" or "compensation"
            && i.ExchangeRate > 0 && i.FinalTotalAmount >= 0 && i.ShortageDeductedAmount >= 0)
            .WithMessage("Thông tin chốt phiếu nhập không hợp lệ.");
        RuleFor(r => r.Input).Must(i => i.Instruments.Count + i.Accessories.Count + i.SpareParts.Count > 0)
            .WithMessage("Phiếu nhập chưa có sản phẩm thực nhận.");
    }
}

public sealed class InvoiceReceiptHandler(IInvoiceReceiptRepository store, ISender sender)
    : IRequestHandler<FinalizeInvoiceCommand, Result<CompletedReceiptDto>>,
      IRequestHandler<RecoverInvoiceDeductionCommand, Result<CompletedReceiptDto>>
{
    /// <summary>Recover a linked interrupted deduction only while its receipt and stock still meet the recovery rules.</summary>
    public Task<Result<CompletedReceiptDto>> Handle(RecoverInvoiceDeductionCommand request, CancellationToken ct)
    {
        return ExecuteAsync(async () =>
    {
        var recordId = request.RecordId;
        var receipt = await store.GetReceiptAsync(recordId, ct);
        if (receipt is null)
        {
            return Result<CompletedReceiptDto>.Failure("Không tìm thấy phiếu nhập.", 404);
        }

        var invoice = await store.GetLinkedInvoiceAsync(recordId, receipt, ct);
        if (invoice is null)
        {
            return Result<CompletedReceiptDto>.Failure("Phiếu nhập chưa có Invoice liên kết.", 409);
        }

        if (receipt.Status == ReceivingRecordStatus.Completed && invoice.Status == ReceivingRecordStatus.Completed)
        {
            return CompletedReceipt(receipt);
        }

        var eligibility = await InvoiceDeductionRecovery.CheckAsync(store, receipt, invoice, ct);
        if (!eligibility.IsSuccess)
        {
            return Result<CompletedReceiptDto>.Failure(eligibility.Error!, eligibility.StatusCode);
        }

        var (contract, lines, accessories) = eligibility.Data!;
        var rate = invoice.ExchangeRate!.Value;
        var locationIds = lines
            .Select(i => i.LocationId)
            .Concat(accessories.Select(a => a.LocationId))
            .ToArray();
        var locations = await store.GetLocationsAsync(locationIds, false, ct);
        await MaterialisePianosAsync(recordId, ct);
        var receivedItems = await ReadReceivedPianosAsync(recordId, rate, locations, ct);
        receivedItems.AddRange(accessories.Select(a => MapAccessory(a, rate, locations)));
        await CompleteAsync(receipt, invoice, contract, receivedItems, [], null, null, ct);
        return CompletedReceipt(receipt);
    }, ct);
    }

    /// <summary>Post actual stock and complete its linked documents together. Replaying a completed receipt returns its original ID.</summary>
    public async Task<Result<CompletedReceiptDto>> Handle(FinalizeInvoiceCommand request, CancellationToken ct)
    {
        var input = request.Input;
        if (input.SpareParts.Count > 0 && !request.CanReceiveSpareParts)
        {
            return Result<CompletedReceiptDto>.Failure("Không đủ quyền nhập linh kiện.", 403);
        }

        return await ExecuteAsync(async () =>
        {
            var invoiceNo = input.InvoiceNo.Trim();
            var invoice = await store.GetInvoiceAsync(invoiceNo, ct);
            if (invoice is null)
            {
                return Result<CompletedReceiptDto>.Failure("Không tìm thấy Invoice.", 404);
            }

            if (invoice.Status is "Cancelled" or "Canceled")
            {
                return Result<CompletedReceiptDto>.Failure("Invoice đã bị hủy.", 409);
            }

            var existing = await store.FindExistingReceiptAsync(invoice, ct);
            if (existing is not null)
            {
                return existing.Status == ReceivingRecordStatus.Completed && existing.ReceivingRecordId == invoice.ReceivingRecordId
                                ? CompletedReceipt(existing)
                                : Result<CompletedReceiptDto>.Failure("Invoice đã có phiếu nhập. Hãy mở phiếu hiện có để kiểm tra.", 409);
            }

            if (invoice.Status == ReceivingRecordStatus.Completed)
            {
                return Result<CompletedReceiptDto>.Failure("Invoice đã hoàn tất.", 409);
            }

            var contract = await store.FindContractAsync(invoice, ct);
            if (contract?.Status is "Cancelled" or "Canceled")
            {
                return Result<CompletedReceiptDto>.Failure("Sales Contract liên kết đã bị hủy.", 409);
            }

            var locationIds = input.Accessories
                .Select(a => a.LocationId)
                .Concat(input.SpareParts.Select(p => p.LocationId))
                .Concat(input.Instruments.SelectMany(g => g.Items.Select(i => i.LocationId)))
                    .Distinct()
                    .ToArray();
            var locations = await store.GetLocationsAsync(locationIds, true, ct);
            if (locationIds.Any(id => !id.HasValue || !locations.ContainsKey(id.Value))
                || input.SpareParts.Any(p => locations[p.LocationId!.Value].LocationType != "SPARE_PART")
                || input.Instruments.Any(g => g.BatchItemId.HasValue || g.IsSparePart == true || g.Items.Count != g.Quantity
                    || g.InstrumentTypeId.GetValueOrDefault() <= 0 || g.ModelId.GetValueOrDefault() <= 0
                    || !string.IsNullOrWhiteSpace(g.InstrumentTypeName) || !string.IsNullOrWhiteSpace(g.ModelName))
                || input.Accessories.Any(a => string.IsNullOrWhiteSpace(a.AccessoryName) || a.StockQuantity < 1))
            {
                return Result<CompletedReceiptDto>.Failure("Sản phẩm thực nhận hoặc vị trí lưu kho không hợp lệ.", 400);
            }

            var created = Require(await sender.Send(new CreateReceivingRecordCommand(new CreateReceivingRecordDto
            {
                InvoiceNo = invoice.InvoiceNo,
                ContractNo = contract?.ContractNo ?? invoice.ContractNo,
                Notes = input.Notes,
                ReceivedDate = input.ReceivedDate
            }), ct));
            var recordId = created.ReceivingRecordId;
            var recordCode = created.ReceivingCode;
            foreach (var group in input.Instruments)
            {
                Require(await sender.Send(new AddReceivingQuantityEntryCommand(recordId, group), ct));
            }

            await MaterialisePianosAsync(recordId, ct);

            var reference = $"Nhập kho từ phiếu {recordCode} (Invoice: {invoice.InvoiceNo})";
            var receivedItems = await ReadReceivedPianosAsync(recordId, input.ExchangeRate, locations, ct, input.ExtraPianoSerials);

            var accessories = input.Accessories.Count > 0
                ? await store.GetAccessoriesAsync(input.Accessories.Select(a => a.LocationId).Distinct().ToArray(), ct)
                : [];
            foreach (var dto in input.Accessories)
            {
                var accessory = dto.ToEntity();
                receivedItems.Add(MapAccessory(accessory, input.ExchangeRate, locations));
                var existingAccessory = accessories.FirstOrDefault(a =>
                    a.LocationId == accessory.LocationId
                    && SameAccessoryField(a.AccessoryName, accessory.AccessoryName)
                    && SameAccessoryField(a.Brand, accessory.Brand)
                    && SameAccessoryField(a.Unit, accessory.Unit));
                if (existingAccessory is null)
                {
                    accessory.Notes = $"{reference} | {dto.Notes}";
                    store.AddAccessory(accessory);
                    accessories.Add(accessory);
                }
                else
                {
                    existingAccessory.StockQuantity += accessory.StockQuantity;
                    existingAccessory.UpdatedAt = DateTime.UtcNow;
                }
            }
            foreach (var part in input.SpareParts)
            {
                var description = part.Description;
                try
                {
                    part.Description = $"{reference} | {description}";
                    var savedPart = Require(await sender.Send(new CreateSparePartCommand(part), ct));
                    receivedItems.Add(new(
                        "SPARE_PART",
                        savedPart.PartName,
                        savedPart.StockQuantity,
                        savedPart.LocationId,
                        LocationLabel(savedPart.LocationId, locations),
                            Math.Round(savedPart.UnitPrice / input.ExchangeRate),
                            ModelNo: savedPart.PartCode));
                }
                finally { part.Description = description; }
            }

            var receipt = await store.GetReceiptAsync(recordId, ct) ?? throw new InvalidOperationException("Created receipt is missing.");
            invoice.FinalTotalAmount = input.FinalTotalAmount;
            invoice.ExchangeRate = input.ExchangeRate;
            invoice.ShortageResolution = input.Resolution;
            invoice.ShortageDeductedAmount = input.ShortageDeductedAmount;
            invoice.CompensationStatus = input.Resolution == "compensation" ? "PendingCompensation" : "None";
            invoice.CompensationNote = input.CompensationNote;
            await CompleteAsync(
                receipt,
                invoice,
                contract,
                receivedItems,
                input.PendingCompensationItems,
                input.ExtraItemsCount,
                    input.ReceivedInvoiceLineIndexes,
                    ct);
            return CompletedReceipt(receipt);
        }, ct);
    }

    private async Task MaterialisePianosAsync(long recordId, CancellationToken ct)
    {
        var lines = await store.GetLinesAsync(recordId, ct);
        var verdicts = lines
            .Select(i => new ReceivingLineInspectionItemDto { ReceivingInstrumentId = i.ReceivingInstrumentId, Result = "Passed" })
            .ToList();
        if (lines.Count > 0)
        {
            Require(await sender.Send(new InspectReceivingRecordCommand(
                recordId,
                new InspectReceivingRecordDto
            {
                Result = "Passed",
                Notes = "Đã chốt nhập kho theo số lượng thực nhận trên Invoice.",
                LineResults = verdicts
            },
                InvoiceCompletion: true), ct));
        }
    }

    private async Task<List<InvoiceReceivedItemDto>> ReadReceivedPianosAsync(
        long recordId,
        decimal rate,
        Dictionary<long, WarehouseLocation> locations,
            CancellationToken ct,
            List<string>? extraPianoSerials = null)
    {
        var extraSerials = (extraPianoSerials ?? []).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var pianos = await store.GetReceivedPianosAsync(recordId, ct);
        return pianos
            .Select(piano => new InvoiceReceivedItemDto(
            "PIANO",
            piano.InstrumentType.TypeName,
            1,
            piano.LocationId,
            LocationLabel(piano.LocationId, locations),
                Math.Round(piano.PurchasePrice / rate),
            piano.Model.Brand.BrandName,
                piano.Model.ModelName,
                piano.SerialNumber,
                piano.Condition,
            IsExtra: piano.SerialNumber is not null && extraSerials.Contains(piano.SerialNumber)))
                .ToList();
    }

    private static bool SameAccessoryField(string? left, string? right)
    {
        return string.Equals(left?.Trim() ?? "", right?.Trim() ?? "", StringComparison.OrdinalIgnoreCase);
    }

    private static InvoiceReceivedItemDto MapAccessory(
        Accessory accessory,
        decimal rate,
        Dictionary<long, WarehouseLocation> locations)
    {
        return new(
            "ACCESSORY",
            accessory.AccessoryName,
            accessory.StockQuantity,
            accessory.LocationId,
                LocationLabel(accessory.LocationId, locations),
                    Math.Round(accessory.PurchasePrice / rate),
                    accessory.Brand);
    }

    private static string? LocationLabel(long? id, Dictionary<long, WarehouseLocation> locations)
    {
        return id.HasValue && locations.TryGetValue(id.Value, out var location)
                ? string.Join(" › ", new[] { location.Zone, location.Aisle, location.Rack ?? location.LocationName ?? location.LocationCode }
                    .Where(value => !string.IsNullOrWhiteSpace(value)))
                : null;
    }

    private async Task CompleteAsync(
        ReceivingRecord receipt,
        CommercialInvoice invoice,
        SalesContract? contract,
        List<InvoiceReceivedItemDto> items,
            List<JsonElement> pendingCompensationItems,
            int? extraItemsCount,
        List<int>? receivedInvoiceLineIndexes,
            CancellationToken ct)
    {
        receipt.Status = ReceivingRecordStatus.Completed;
        receipt.CifTotal = invoice.FinalTotalAmount;
        receipt.UpdatedAt = DateTime.UtcNow;
        invoice.Status = ReceivingRecordStatus.Completed;
        invoice.ReceivingRecordId = receipt.ReceivingRecordId;
        invoice.ReceivingCode = receipt.ReceivingCode;
        invoice.ReceivingRecordJson = JsonSerializer.Serialize(new
        {
            receipt.ReceivingRecordId,
            receipt.ReceivingCode,
            receipt.ReceivedDate,
            receipt.Status,
            invoice.InvoiceNo,
            receipt.ContractNo,
            invoice.FinalTotalAmount,
            invoice.ExchangeRate,
            items,
            pendingCompensationItems,
            extraItemsCount,
            receivedInvoiceLineIndexes
        }, InvoiceReceiptSnapshot.Json);
        invoice.UpdatedAt = receipt.UpdatedAt;
        if (contract is not null)
        {
            contract.Status = ReceivingRecordStatus.Completed;
            contract.UpdatedAt = receipt.UpdatedAt;
        }
        await store.SaveAsync(ct);
    }

    private static Result<CompletedReceiptDto> CompletedReceipt(ReceivingRecord receipt)
    {
        return Result<CompletedReceiptDto>.Success(new(receipt.ReceivingRecordId, receipt.ReceivingCode, receipt.Status));
    }

    private static T Require<T>(Result<T> result)
    {
        return result.IsSuccess && result.Data is not null
        ? result.Data : throw new ReceivingFailure(result.StatusCode, result.Error ?? "Không thể chốt phiếu nhập kho.");
    }

    private sealed class ReceivingFailure(int statusCode, string message) : Exception(message)
    {
        public int StatusCode { get; } = statusCode;
    }

    private async Task<Result<CompletedReceiptDto>> ExecuteAsync(Func<Task<Result<CompletedReceiptDto>>> operation, CancellationToken ct)
    {
        try
        {
            return await store.ExecuteAsync(operation, ct);
        }
        catch (ReceivingFailure error)
        {
            return Result<CompletedReceiptDto>.Failure(error.Message, error.StatusCode);
        }
    }
}
