using System.Data;
using System.Text.Json;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Application.Features.SpareParts.Commands;
using PianoBeauty.Application.Features.SpareParts.DTOs;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/receiving/records/finalize-invoice")]
[PermissionAuthorize(PermissionCodes.InventoryRead)]
[PermissionAuthorize(PermissionCodes.InventoryWrite)]
public sealed class InvoiceReceivingController(PianoBeautyDbContext db, ISender sender, IAuthorizationService authorization) : ControllerBase
{
    internal static readonly JsonSerializerOptions SnapshotJson = new(JsonSerializerDefaults.Web);

    [HttpPost("{recordId:long}/recover-deduction")]
    public Task<IActionResult> RecoverDeduction(long recordId, CancellationToken ct) => ExecuteAsync(async () =>
    {
        var receipt = await db.ReceivingRecords.SingleOrDefaultAsync(r => r.ReceivingRecordId == recordId, ct);
        if (receipt is null) return NotFound(new { message = "Không tìm thấy phiếu nhập." });

        var invoice = await db.CommercialInvoices.SingleOrDefaultAsync(i => i.ReceivingRecordId == recordId
            && i.InvoiceNo == receipt.InvoiceNo && i.ReceivingCode == receipt.ReceivingCode, ct);
        if (invoice is null) return Conflict(new { message = "Phiếu nhập chưa có Invoice liên kết." });
        if (receipt.Status == ReceivingRecordStatus.Completed && invoice.Status == ReceivingRecordStatus.Completed)
            return CompletedReceipt(receipt);

        if (!IsInterruptedDeduction(receipt.Status, receipt.BatchId, invoice)
            || await db.WarehousePlacementTasks.AnyAsync(t => t.ReceivingRecordId == recordId, ct))
            return Conflict(new { message = "Phiếu nhập không đủ điều kiện chốt lại khoản khấu trừ đã lưu." });

        var contract = await FindContractAsync(invoice, ct);
        if (contract?.Status is "Cancelled" or "Canceled")
            return Conflict(new { message = "Sales Contract liên kết đã bị hủy." });

        var lines = await db.ReceivingInstruments.Where(i => i.ReceivingRecordId == recordId).ToListAsync(ct);
        var enteredQuantity = await db.ReceivingQuantityEntries.Where(e => e.ReceivingRecordId == recordId)
            .SumAsync(e => e.Quantity, ct);
        var reference = $"Nhập kho từ phiếu {receipt.ReceivingCode} (Invoice: {invoice.InvoiceNo}";
        var accessories = await db.Accessories.AsNoTracking()
            .Where(a => a.Notes != null && a.Notes.StartsWith(reference + " |")).ToListAsync(ct);
        var parts = await db.SpareParts.AsNoTracking()
            .Where(p => p.Description != null && (p.Description.StartsWith(reference + " |")
                || p.Description.StartsWith(reference + ") |"))).ToListAsync(ct);
        if (enteredQuantity != lines.Count || lines.Any(i => !i.LocationId.HasValue || i.MaterialisedInstrumentId.HasValue
                || i.InspectionResult != "Pending")
            || accessories.Any(a => a.StockQuantity <= 0 || a.CreatedAt < receipt.CreatedAt || a.UpdatedAt > receipt.UpdatedAt)
            || parts.Count > 0 || lines.Count + accessories.Count == 0)
            return Conflict(new { message = "Dữ liệu thực nhận đã thay đổi hoặc chưa đầy đủ. Không thể tự động chốt lại phiếu." });

        var rate = invoice.ExchangeRate!.Value;
        var locationIds = lines.Select(i => i.LocationId).Concat(accessories.Select(a => a.LocationId)).ToArray();
        var locations = await db.WarehouseLocations.Where(l => locationIds.Contains(l.LocationId)).ToDictionaryAsync(l => l.LocationId, ct);
        await MaterialisePianosAsync(recordId, ct);
        var receivedItems = await ReadReceivedPianosAsync(recordId, rate, locations, ct);
        receivedItems.AddRange(accessories.Select(a => MapAccessory(a, rate, locations)));
        await CompleteAsync(receipt, invoice, contract, receivedItems, [], null, null, ct);
        return CompletedReceipt(receipt);
    }, ct);

    internal static bool IsInterruptedDeduction(string status, long? batchId, CommercialInvoice invoice)
        => status == ReceivingRecordStatus.Draft && batchId is null && invoice.Status == "AwaitingReceiving"
            && invoice.ShortageResolution == "deduct" && invoice.ShortageDeductedAmount is > 0
            && invoice.FinalTotalAmount is >= 0 && invoice.ExchangeRate is > 0
            && string.IsNullOrWhiteSpace(invoice.ReceivingRecordJson);

    [HttpPost]
    public async Task<IActionResult> FinalizeInvoice(FinalizeInvoiceDto input, CancellationToken ct)
    {
        if (input.Resolution is not ("full" or "deduct" or "compensation") || input.ExchangeRate <= 0
            || input.FinalTotalAmount < 0 || input.ShortageDeductedAmount < 0)
            return BadRequest(new { message = "Thông tin chốt phiếu nhập không hợp lệ." });

        if (input.Instruments.Count + input.Accessories.Count + input.SpareParts.Count == 0)
            return BadRequest(new { message = "Phiếu nhập chưa có sản phẩm thực nhận." });

        if (input.SpareParts.Count > 0)
        {
            var read = await authorization.AuthorizeAsync(User, PermissionCodes.PolicyPrefix + PermissionCodes.MasterDataRead);
            var write = await authorization.AuthorizeAsync(User, PermissionCodes.PolicyPrefix + PermissionCodes.MasterDataWrite);
            if (!read.Succeeded || !write.Succeeded) return Forbid();
        }

        return await ExecuteAsync(async () =>
        {
            var invoiceNo = input.InvoiceNo.Trim();
            var invoice = await db.CommercialInvoices.SingleOrDefaultAsync(i => i.InvoiceNo == invoiceNo, ct);
            if (invoice is null) return NotFound(new { message = "Không tìm thấy Invoice." });
            if (invoice.Status is "Cancelled" or "Canceled")
                return Conflict(new { message = "Invoice đã bị hủy." });

            var existing = await db.ReceivingRecords.FirstOrDefaultAsync(r => r.ReceivingRecordId == invoice.ReceivingRecordId
                || (r.InvoiceNo == invoice.InvoiceNo && r.Status != ReceivingRecordStatus.Cancelled), ct);
            if (existing is not null)
                return existing.Status == ReceivingRecordStatus.Completed && existing.ReceivingRecordId == invoice.ReceivingRecordId
                    ? Ok(new { existing.ReceivingRecordId, existing.ReceivingCode, existing.Status })
                    : Conflict(new { message = "Invoice đã có phiếu nhập. Hãy mở phiếu hiện có để kiểm tra." });
            if (invoice.Status == ReceivingRecordStatus.Completed)
                return Conflict(new { message = "Invoice đã hoàn tất." });

            var contract = await FindContractAsync(invoice, ct);
            if (contract?.Status is "Cancelled" or "Canceled")
                return Conflict(new { message = "Sales Contract liên kết đã bị hủy." });

            var locationIds = input.Accessories.Select(a => a.LocationId).Concat(input.SpareParts.Select(p => p.LocationId))
                .Concat(input.Instruments.SelectMany(g => g.Items.Select(i => i.LocationId))).Distinct().ToArray();
            var locations = await db.WarehouseLocations.Where(l => l.IsActive && locationIds.Contains(l.LocationId))
                .ToDictionaryAsync(l => l.LocationId, ct);
            if (locationIds.Any(id => !id.HasValue || !locations.ContainsKey(id.Value))
                || input.SpareParts.Any(p => locations[p.LocationId!.Value].LocationType != "SPARE_PART")
                || input.Instruments.Any(g => g.BatchItemId.HasValue || g.IsSparePart == true || g.Items.Count != g.Quantity
                    || g.InstrumentTypeId.GetValueOrDefault() <= 0 || g.ModelId.GetValueOrDefault() <= 0
                    || !string.IsNullOrWhiteSpace(g.InstrumentTypeName) || !string.IsNullOrWhiteSpace(g.ModelName))
                || input.Accessories.Any(a => string.IsNullOrWhiteSpace(a.AccessoryName) || a.StockQuantity < 1))
                return BadRequest(new { message = "Sản phẩm thực nhận hoặc vị trí lưu kho không hợp lệ." });

            var created = Require(await sender.Send(new CreateReceivingRecordCommand(new CreateReceivingRecordDto
            {
                InvoiceNo = invoice.InvoiceNo, ContractNo = contract?.ContractNo ?? invoice.ContractNo,
                Notes = input.Notes, ReceivedDate = input.ReceivedDate
            }), ct));
            var recordId = created.ReceivingRecordId;
            var recordCode = created.ReceivingCode;
            foreach (var group in input.Instruments)
                Require(await sender.Send(new AddReceivingQuantityEntryCommand(recordId, group), ct));

            await MaterialisePianosAsync(recordId, ct);

            var reference = $"Nhập kho từ phiếu {recordCode} (Invoice: {invoice.InvoiceNo})";
            var receivedItems = await ReadReceivedPianosAsync(recordId, input.ExchangeRate, locations, ct, input.ExtraPianoSerials);

            var accessories = input.Accessories.Count > 0
                ? await db.Accessories.OrderBy(a => a.AccessoryId).ToListAsync(ct)
                : [];
            foreach (var dto in input.Accessories)
            {
                var accessory = AccessoriesController.BuildAccessory(dto);
                receivedItems.Add(MapAccessory(accessory, input.ExchangeRate, locations));
                var existingAccessory = accessories.FirstOrDefault(a =>
                    a.LocationId == accessory.LocationId
                    && SameAccessoryField(a.AccessoryName, accessory.AccessoryName)
                    && SameAccessoryField(a.Brand, accessory.Brand)
                    && SameAccessoryField(a.Unit, accessory.Unit));
                if (existingAccessory is null)
                {
                    accessory.Notes = $"{reference} | {dto.Notes}";
                    db.Accessories.Add(accessory);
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
                    receivedItems.Add(new("SPARE_PART", savedPart.PartName, savedPart.StockQuantity, savedPart.LocationId,
                        LocationLabel(savedPart.LocationId, locations), Math.Round(savedPart.UnitPrice / input.ExchangeRate), ModelNo: savedPart.PartCode));
                }
                finally { part.Description = description; }
            }

            var receipt = await db.ReceivingRecords.SingleAsync(r => r.ReceivingRecordId == recordId, ct);
            invoice.FinalTotalAmount = input.FinalTotalAmount;
            invoice.ExchangeRate = input.ExchangeRate;
            invoice.ShortageResolution = input.Resolution;
            invoice.ShortageDeductedAmount = input.ShortageDeductedAmount;
            invoice.CompensationStatus = input.Resolution == "compensation" ? "PendingCompensation" : "None";
            invoice.CompensationNote = input.CompensationNote;
            await CompleteAsync(receipt, invoice, contract, receivedItems, input.PendingCompensationItems,
                input.ExtraItemsCount, input.ReceivedInvoiceLineIndexes, ct);
            return CompletedReceipt(receipt);
        }, ct);
    }

    private async Task<IActionResult> ExecuteAsync(Func<Task<IActionResult>> operation, CancellationToken ct)
    {
        try
        {
            return await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
            {
                db.ChangeTracker.Clear();
                await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
                var result = await operation();
                if (result is OkObjectResult) await transaction.CommitAsync(ct);
                return result;
            });
        }
        catch (ReceivingFailure error)
        {
            return StatusCode(error.StatusCode, new { message = error.Message });
        }
        catch (DbUpdateException)
        {
            return Conflict(new { message = "Dữ liệu kho đã thay đổi trong lúc lưu. Vui lòng kiểm tra lại vị trí, serial và mã hàng." });
        }
    }

    private async Task<SalesContract?> FindContractAsync(CommercialInvoice invoice, CancellationToken ct)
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

    private async Task MaterialisePianosAsync(long recordId, CancellationToken ct)
    {
        var lines = await db.ReceivingInstruments.Where(i => i.ReceivingRecordId == recordId)
            .Select(i => new ReceivingLineInspectionItemDto { ReceivingInstrumentId = i.ReceivingInstrumentId, Result = "Passed" })
            .ToListAsync(ct);
        if (lines.Count > 0)
            Require(await sender.Send(new InspectReceivingRecordCommand(recordId, new InspectReceivingRecordDto
            {
                Result = "Passed", Notes = "Đã chốt nhập kho theo số lượng thực nhận trên Invoice.", LineResults = lines
            }, InvoiceCompletion: true), ct));
    }

    private async Task<List<InvoiceReceivedItemDto>> ReadReceivedPianosAsync(long recordId, decimal rate,
        Dictionary<long, WarehouseLocation> locations, CancellationToken ct, List<string>? extraPianoSerials = null)
    {
        var extraSerials = (extraPianoSerials ?? []).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var pianos = await db.ReceivingInstruments.AsNoTracking()
            .Where(i => i.ReceivingRecordId == recordId && i.MaterialisedInstrumentId.HasValue)
            .OrderBy(i => i.ReceivingInstrumentId)
            .Select(i => new { i.LocationId, i.PurchasePrice, i.SerialNumber, i.Condition,
                i.Model.ModelName, i.Model.Brand.BrandName, i.InstrumentType.TypeName }).ToListAsync(ct);
        return pianos.Select(piano => new InvoiceReceivedItemDto("PIANO", piano.TypeName, 1, piano.LocationId,
            LocationLabel(piano.LocationId, locations), Math.Round(piano.PurchasePrice / rate),
            piano.BrandName, piano.ModelName, piano.SerialNumber, piano.Condition,
            IsExtra: piano.SerialNumber is not null && extraSerials.Contains(piano.SerialNumber))).ToList();
    }

    private static bool SameAccessoryField(string? left, string? right)
        => string.Equals(left?.Trim() ?? "", right?.Trim() ?? "", StringComparison.OrdinalIgnoreCase);

    private static InvoiceReceivedItemDto MapAccessory(Accessory accessory, decimal rate, Dictionary<long, WarehouseLocation> locations)
        => new("ACCESSORY", accessory.AccessoryName, accessory.StockQuantity, accessory.LocationId,
            LocationLabel(accessory.LocationId, locations), Math.Round(accessory.PurchasePrice / rate), accessory.Brand);

    private static string? LocationLabel(long? id, Dictionary<long, WarehouseLocation> locations)
        => id.HasValue && locations.TryGetValue(id.Value, out var location)
            ? string.Join(" › ", new[] { location.Zone, location.Aisle, location.Rack ?? location.LocationName ?? location.LocationCode }
                .Where(value => !string.IsNullOrWhiteSpace(value)))
            : null;

    private async Task CompleteAsync(ReceivingRecord receipt, CommercialInvoice invoice, SalesContract? contract,
        List<InvoiceReceivedItemDto> items, List<JsonElement> pendingCompensationItems, int? extraItemsCount,
        List<int>? receivedInvoiceLineIndexes, CancellationToken ct)
    {
        receipt.Status = ReceivingRecordStatus.Completed;
        receipt.CifTotal = invoice.FinalTotalAmount;
        receipt.UpdatedAt = DateTime.UtcNow;
        invoice.Status = ReceivingRecordStatus.Completed;
        invoice.ReceivingRecordId = receipt.ReceivingRecordId;
        invoice.ReceivingCode = receipt.ReceivingCode;
        invoice.ReceivingRecordJson = JsonSerializer.Serialize(new
        {
            receipt.ReceivingRecordId, receipt.ReceivingCode, receipt.ReceivedDate, receipt.Status, invoice.InvoiceNo, receipt.ContractNo,
            invoice.FinalTotalAmount, invoice.ExchangeRate, items, pendingCompensationItems, extraItemsCount, receivedInvoiceLineIndexes
        }, SnapshotJson);
        invoice.UpdatedAt = receipt.UpdatedAt;
        if (contract is not null)
        {
            contract.Status = ReceivingRecordStatus.Completed;
            contract.UpdatedAt = receipt.UpdatedAt;
        }
        await db.SaveChangesAsync(ct);
    }

    private OkObjectResult CompletedReceipt(ReceivingRecord receipt)
        => Ok(new { receipt.ReceivingRecordId, receipt.ReceivingCode, receipt.Status });

    private static T Require<T>(Result<T> result) => result.IsSuccess && result.Data is not null
        ? result.Data : throw new ReceivingFailure(result.StatusCode, result.Error ?? "Không thể chốt phiếu nhập kho.");

    private sealed class ReceivingFailure(int statusCode, string message) : Exception(message)
    {
        public int StatusCode { get; } = statusCode;
    }

    public sealed record FinalizeInvoiceDto(
        string InvoiceNo, DateTime? ReceivedDate, string? Notes, string Resolution, decimal FinalTotalAmount,
        decimal ExchangeRate, decimal ShortageDeductedAmount, string? CompensationNote, int ExtraItemsCount,
        List<JsonElement> PendingCompensationItems, List<AddReceivingQuantityEntryDto> Instruments,
        List<CreateAccessoryDto> Accessories, List<CreateSparePartDto> SpareParts, List<int>? ReceivedInvoiceLineIndexes = null,
        List<string>? ExtraPianoSerials = null);
}
