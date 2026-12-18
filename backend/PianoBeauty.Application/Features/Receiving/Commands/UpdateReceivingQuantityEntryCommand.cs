using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving.Commands;

public record UpdateReceivingQuantityEntryCommand(
    long ReceivingRecordId,
    long EntryId,
    UpdateReceivingQuantityEntryDto Dto) : IRequest<Result<ReceivingRecordDto>>;

public sealed class UpdateReceivingQuantityEntryCommandHandler
    : IRequestHandler<UpdateReceivingQuantityEntryCommand, Result<ReceivingRecordDto>>
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public UpdateReceivingQuantityEntryCommandHandler(IUnitOfWork uow, ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    public async Task<Result<ReceivingRecordDto>> Handle(
        UpdateReceivingQuantityEntryCommand request,
        CancellationToken cancellationToken)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.UserId is null)
        {
            return Result<ReceivingRecordDto>.Failure("Chưa đăng nhập", 401);
        }

        var record = await _uow.ReceivingRecords.GetByIdWithDetailsAsync(
            request.ReceivingRecordId, cancellationToken);
        if (record is null)
        {
            return Result<ReceivingRecordDto>.Failure("Không tìm thấy phiếu nhập", 404);
        }

        if (record.Status is not ("Draft" or "Inspecting" or "PendingPlacement"))
        {
            return Result<ReceivingRecordDto>.Failure("Phiếu nhập không còn ở trạng thái kiểm hàng", 409);
        }

        var entry = record.QuantityEntries.FirstOrDefault(e => e.ReceivingQuantityEntryId == request.EntryId);
        if (entry is null)
        {
            return Result<ReceivingRecordDto>.Failure("Không tìm thấy đợt thực nhận", 404);
        }

        var oldQuantity = entry.Quantity;
        var newQuantity = request.Dto.Quantity;
        var delta = newQuantity - oldQuantity;

        // Ở trạng thái "Chờ xếp kho" Owner chỉ được điều chỉnh vị trí lưu kho cho đàn;
        // số lượng đã được xác nhận nên không được thay đổi nữa.
        if (ReceivingRecordStatus.IsPendingPlacement(record.Status) && delta != 0)
        {
            return Result<ReceivingRecordDto>.Failure(
                "Phiếu đã xác nhận đủ số lượng thực tế, chỉ được điều chỉnh vị trí lưu kho", 409);
        }

        // Ở trạng thái "Chờ xếp kho" các dòng đã qua kiểm tra (InspectionResult = Passed)
        // nhưng chưa được ghi vào kho; Owner chỉ được đổi vị trí lưu kho cho chúng.
        var isPendingPlacement = ReceivingRecordStatus.IsPendingPlacement(record.Status);

        var receivedAt = request.Dto.ReceivedAt?.ToUniversalTime() ?? entry.ReceivedAt;

        WarehouseLocation? location = null;
        if (request.Dto.LocationId.HasValue)
        {
            location = await _uow.WarehouseLocations.GetByIdAsync(request.Dto.LocationId.Value);
            if (location is null || !location.IsActive)
            {
                return Result<ReceivingRecordDto>.Failure("Vị trí lưu kho không hợp lệ", 400);
            }
        }

        BatchItem? batchItem = null;
        if (entry.BatchItemId.HasValue)
        {
            batchItem = record.Batch?.BatchItems.FirstOrDefault(i => i.BatchItemId == entry.BatchItemId.Value);
        }

        var isSparePart = (request.Dto.IsSparePart ?? false)
            || (batchItem?.IsSparePart ?? false)
            || batchItem?.SparePartId != null
            || (entry.Notes != null && (entry.Notes.ToLower().Contains("linh kiện") || entry.Notes.ToLower().Contains("linh kien") || entry.Notes.ToLower().Contains("spare part")))
            || (entry.InstrumentName != null && (entry.InstrumentName.ToLower().Contains("linh kiện") || entry.InstrumentName.ToLower().Contains("linh kien")));

        if (!isSparePart && request.Dto.Items != null && request.Dto.Items.Count > 0)
        {
            var missingSerial = request.Dto.Items.Any(i => string.IsNullOrWhiteSpace(i.SerialNumber));
            if (missingSerial)
            {
                return Result<ReceivingRecordDto>.Failure("Số Serial Number là bắt buộc cho tất cả các cây đàn.", 400);
            }

            var serials = request.Dto.Items
                .Select(i => i.SerialNumber?.Trim())
                .Where(s => !string.IsNullOrWhiteSpace(s))
                .Select(s => s!)
                .ToList();

            var duplicates = serials
                .GroupBy(s => s, StringComparer.OrdinalIgnoreCase)
                .Where(g => g.Count() > 1)
                .Select(g => g.First())
                .ToList();

            if (duplicates.Count > 0)
            {
                return Result<ReceivingRecordDto>.Failure(
                    $"Số serial '{string.Join(", ", duplicates)}' bị trùng lặp trong danh sách sản phẩm", 400);
            }

            var oldContainerName = entry.ContainerName;
            var isEntryOutside = !entry.BatchItemId.HasValue || (entry.Notes != null && entry.Notes.ToLower().Contains("ngoài po"));

            var currentEntryInstruments = record.Instruments
                .Where(i => i.InstrumentTypeId == entry.InstrumentTypeId &&
                            i.ModelId == entry.ModelId &&
                            (isPendingPlacement
                                ? !i.MaterialisedInstrumentId.HasValue
                                : i.InspectionResult == "Pending") &&
                            (i.Notes != null && i.Notes.Contains($"Container: {oldContainerName}")) &&
                            (isEntryOutside
                                ? (i.Notes != null && i.Notes.ToLower().Contains("ngoài po"))
                                : (i.Notes == null || !i.Notes.ToLower().Contains("ngoài po"))))
                .Take(oldQuantity)
                .ToList();

            var excludeIds = currentEntryInstruments.Select(i => i.ReceivingInstrumentId).ToList();

            var distinctSerials = serials.Distinct(StringComparer.OrdinalIgnoreCase).ToList();
            var existingInventorySerials = await _uow.Instruments.FindExistingSerialNumbersAsync(
                distinctSerials, cancellationToken: cancellationToken);
            var existingReceivingSerials = await _uow.ReceivingInstruments.FindExistingSerialNumbersAsync(
                distinctSerials, excludeIds, cancellationToken);
            foreach (var serial in distinctSerials)
            {
                if (existingInventorySerials.Contains(serial))
                {
                    return Result<ReceivingRecordDto>.Failure(
                        $"Số serial '{serial}' đã tồn tại trong kho hàng (database)", 409);
                }

                if (existingReceivingSerials.Contains(serial))
                {
                    return Result<ReceivingRecordDto>.Failure(
                        $"Số serial '{serial}' đã tồn tại trong phiếu nhập kho khác hoặc container khác", 409);
                }
            }
        }

        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            var oldContainerName = entry.ContainerName;
            entry.ContainerName = request.Dto.ContainerName.Trim();
            entry.Quantity = newQuantity;
            entry.LocationId = location?.LocationId;
            entry.Notes = request.Dto.Notes?.Trim();
            entry.ReceivedAt = receivedAt;

            await _uow.ReceivingQuantityEntries.UpdateAsync(entry, ct);

            BatchItem? batchItem = null;
            if (entry.BatchItemId.HasValue)
            {
                batchItem = record.Batch?.BatchItems.FirstOrDefault(i => i.BatchItemId == entry.BatchItemId.Value);
            }

            var isSparePart = (request.Dto.IsSparePart ?? false)
                || (batchItem?.IsSparePart ?? false)
                || batchItem?.SparePartId != null
                || (entry.Notes != null && (entry.Notes.ToLower().Contains("linh kiện") || entry.Notes.ToLower().Contains("linh kien") || entry.Notes.ToLower().Contains("spare part")))
                || (entry.InstrumentName != null && (entry.InstrumentName.ToLower().Contains("linh kiện") || entry.InstrumentName.ToLower().Contains("linh kien")));

            if (isSparePart && !(entry.Notes?.Contains("linh kiện", StringComparison.OrdinalIgnoreCase) ?? false))
            {
                entry.Notes = string.IsNullOrWhiteSpace(entry.Notes) ? "[Linh kiện]" : $"[Linh kiện] {entry.Notes}";
            }

            if (isSparePart && location != null)
            {
                SparePart? sparePart = null;
                if (batchItem?.SparePart != null)
                {
                    sparePart = batchItem.SparePart;
                }
                else if (batchItem?.SparePartId != null)
                {
                    sparePart = await _uow.SpareParts.GetByIdAsync(batchItem.SparePartId.Value, ct);
                }
                else if (!string.IsNullOrWhiteSpace(entry.InstrumentName))
                {
                    var allParts = await _uow.SpareParts.GetAllAsync();
                    sparePart = allParts.FirstOrDefault(sp => string.Equals(sp.PartName.Trim(), entry.InstrumentName.Trim(), StringComparison.OrdinalIgnoreCase));
                }

                if (sparePart != null)
                {
                    sparePart.LocationId = location.LocationId;
                    sparePart.UpdatedAt = DateTime.UtcNow;
                    await _uow.SpareParts.UpdateAsync(sparePart, ct);
                }
            }

            // Synchronize instruments only for non-spare parts
            if (!isSparePart)
            {
                var isEntryOutside = !entry.BatchItemId.HasValue || (entry.Notes != null && entry.Notes.ToLower().Contains("ngoài po"));
                var existingInstruments = record.Instruments
                    .Where(i => i.InstrumentTypeId == entry.InstrumentTypeId &&
                                i.ModelId == entry.ModelId &&
                                (isPendingPlacement
                                    ? !i.MaterialisedInstrumentId.HasValue
                                    : i.InspectionResult == "Pending") &&
                                (i.Notes != null && i.Notes.Contains($"Container: {oldContainerName}")) &&
                                (isEntryOutside
                                    ? (i.Notes != null && i.Notes.ToLower().Contains("ngoài po"))
                                    : (i.Notes == null || !i.Notes.ToLower().Contains("ngoài po"))))
                    .Take(oldQuantity)
                    .ToList();

                if (existingInstruments.Count < oldQuantity)
                {
                    var more = record.Instruments
                        .Where(i => i.InstrumentTypeId == entry.InstrumentTypeId &&
                                    i.ModelId == entry.ModelId &&
                                    (isPendingPlacement
                                        ? !i.MaterialisedInstrumentId.HasValue
                                        : i.InspectionResult == "Pending") &&
                                    (i.Notes != null && i.Notes.Contains($"Container: {oldContainerName}")) &&
                                    !existingInstruments.Contains(i))
                        .Take(oldQuantity - existingInstruments.Count)
                        .ToList();
                    existingInstruments.AddRange(more);
                }

                var updateCount = Math.Min(existingInstruments.Count, newQuantity);
                for (var i = 0; i < updateCount; i++)
                {
                    var inst = existingInstruments[i];
                    var itemDetail = request.Dto.Items != null && request.Dto.Items.Count > i
                        ? request.Dto.Items[i]
                        : null;

                    if (itemDetail != null)
                    {
                        inst.SerialNumber = itemDetail.SerialNumber?.Trim();
                        inst.Year = itemDetail.Year;
                        inst.Origin = itemDetail.Origin?.Trim();
                        // Vị trí của chính cây đàn là chuẩn khi client gửi chi
                        // tiết — null nghĩa là Owner chưa chọn ô cho cây này và
                        // phải được giữ null. Chỉ kế thừa vị trí của dòng nhập khi
                        // KHÔNG gửi chi tiết (luồng PO ghi nhận theo container).
                        // Nếu không, nhiều cây sẽ dùng chung một ô lưu kho và
                        // phiếu không thể gửi yêu cầu xếp kho.
                        inst.LocationId = itemDetail.LocationId;
                        inst.IsRepairable = itemDetail.IsRepairable;
                    }
                    else if (location != null)
                    {
                        inst.LocationId = location.LocationId;
                    }

                    if (itemDetail?.IsRepairable.HasValue == true)
                    {
                        inst.IsRepairable = itemDetail.IsRepairable;
                    }

                    var notes = new[]
                    {
                        $"Tên đàn: {entry.InstrumentName}",
                        batchItem is null ? "Sản phẩm giao ngoài PO" : null,
                        $"Container: {entry.ContainerName}",
                        itemDetail?.IsRepairable.HasValue == true
                            ? (itemDetail.IsRepairable.Value ? "Khả năng sửa chữa: Có thể sửa chữa" : "Khả năng sửa chữa: Không thể sửa chữa")
                            : null,
                        request.Dto.Notes
                    };
                    inst.Notes = string.Join("; ", notes.Where(v => !string.IsNullOrWhiteSpace(v)));
                    await _uow.ReceivingInstruments.UpdateAsync(inst, ct);
                }

                if (newQuantity > existingInstruments.Count)
                {
                    for (var i = existingInstruments.Count; i < newQuantity; i++)
                    {
                        var itemDetail = request.Dto.Items != null && request.Dto.Items.Count > i
                            ? request.Dto.Items[i]
                            : null;

                        var notes = new[]
                        {
                            $"Tên đàn: {entry.InstrumentName}",
                            batchItem is null ? "Sản phẩm giao ngoài PO" : null,
                            $"Container: {entry.ContainerName}",
                            itemDetail?.IsRepairable.HasValue == true
                                ? (itemDetail.IsRepairable.Value ? "Khả năng sửa chữa: Có thể sửa chữa" : "Khả năng sửa chữa: Không thể sửa chữa")
                                : null,
                            request.Dto.Notes
                        };

                        await _uow.ReceivingInstruments.AddAsync(new ReceivingInstrument
                        {
                            ReceivingRecordId = record.ReceivingRecordId,
                            InstrumentTypeId = entry.InstrumentTypeId,
                            ModelId = entry.ModelId,
                            LocationId = itemDetail?.LocationId ?? entry.LocationId,
                            SerialNumber = itemDetail?.SerialNumber?.Trim(),
                            Year = itemDetail?.Year,
                            Origin = itemDetail?.Origin?.Trim(),
                            Condition = batchItem?.Condition ?? existingInstruments.FirstOrDefault()?.Condition ?? (itemDetail?.IsRepairable.HasValue == true ? "Used" : "New"),
                            IsRepairable = itemDetail?.IsRepairable,
                            PurchasePrice = batchItem?.ProposedPurchasePrice ?? 0,
                            CurrentCostPrice = batchItem?.ProposedPurchasePrice ?? 0,
                            InspectionResult = "Pending",
                            Notes = string.Join("; ", notes.Where(v => !string.IsNullOrWhiteSpace(v)))
                        }, ct);
                    }
                }
                else if (newQuantity < existingInstruments.Count)
                {
                    var toRemove = existingInstruments.Skip(newQuantity).ToList();
                    await _uow.ReceivingInstruments.RemoveRangeAsync(toRemove, ct);
                }
            }

            await PurchaseOrderReceivingStatus.SynchronizeAsync(_uow, record);
        }, cancellationToken);

        var hydrated = await _uow.ReceivingRecords.GetByIdWithDetailsAsync(
            request.ReceivingRecordId, cancellationToken);
        return Result<ReceivingRecordDto>.Success(
            PianoBeauty.Application.Features.Receiving.Queries.GetReceivingRecordByIdQueryHandler.MapToDto(hydrated!, null), 200);
    }
}

public sealed class UpdateReceivingQuantityEntryCommandValidator : AbstractValidator<UpdateReceivingQuantityEntryCommand>
{
    public UpdateReceivingQuantityEntryCommandValidator()
    {
        RuleFor(x => x.ReceivingRecordId).GreaterThan(0);
        RuleFor(x => x.EntryId).GreaterThan(0);
        RuleFor(x => x.Dto.ContainerName)
            .NotEmpty().WithMessage("Tên container/lô nhận không được để trống")
            .MaximumLength(150);
        RuleFor(x => x.Dto.Quantity)
            .GreaterThan(0).WithMessage("Số lượng thực nhận phải lớn hơn 0")
            .LessThanOrEqualTo(10000);
        RuleFor(x => x.Dto.Notes).MaximumLength(1000);
    }
}
