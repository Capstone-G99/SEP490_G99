using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving.Commands;

public record AddReceivingQuantityEntryCommand(
    long ReceivingRecordId,
    AddReceivingQuantityEntryDto Dto) : IRequest<Result<ReceivingRecordDto>>;

public sealed class AddReceivingQuantityEntryCommandHandler
    : IRequestHandler<AddReceivingQuantityEntryCommand, Result<ReceivingRecordDto>>
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public AddReceivingQuantityEntryCommandHandler(IUnitOfWork uow, ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    public async Task<Result<ReceivingRecordDto>> Handle(
        AddReceivingQuantityEntryCommand request,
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

        if (record.Status is not ("Draft" or "Inspecting"))
        {
            return Result<ReceivingRecordDto>.Failure("Phiếu nhập không còn ở trạng thái kiểm hàng", 409);
        }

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
        long instrumentTypeId;
        long modelId;
        string instrumentName;
        string condition;
        decimal purchasePrice;
        string? serialNumber;

        if (request.Dto.BatchItemId.HasValue)
        {
            batchItem = record.Batch?.BatchItems.FirstOrDefault(
                item => item.BatchItemId == request.Dto.BatchItemId.Value);
            if (batchItem is null)
            {
                return Result<ReceivingRecordDto>.Failure("Sản phẩm không thuộc PO của phiếu nhập này", 404);
            }

            instrumentTypeId = batchItem.InstrumentTypeId;
            modelId = batchItem.ModelId;
            instrumentName = batchItem.InstrumentName ?? batchItem.InstrumentModel?.ModelName ?? "Sản phẩm PO";
            condition = batchItem.Condition;
            purchasePrice = batchItem.ProposedPurchasePrice;
            serialNumber = batchItem.SerialNumber;
        }
        else if (request.Dto.IsSparePart == true)
        {
            var partName = request.Dto.PartName?.Trim() ?? request.Dto.InstrumentName?.Trim() ?? "Linh kiện ngoài PO";
            var firstType = (await _uow.InstrumentTypes.GetAllAsync()).FirstOrDefault();
            var firstModel = (await _uow.InstrumentModels.GetAllAsync()).FirstOrDefault();

            instrumentTypeId = firstType?.InstrumentTypeId ?? 1;
            modelId = firstModel?.ModelId ?? 1;
            instrumentName = partName;
            condition = "New";
            purchasePrice = 0;
            serialNumber = null;
        }
        else
        {
            var typeName = request.Dto.InstrumentTypeName?.Trim();
            var modelName = request.Dto.ModelName?.Trim();
            var instName = request.Dto.InstrumentName?.Trim();

            if (string.IsNullOrWhiteSpace(instName))
            {
                instName = modelName;
            }

            InstrumentType? type = null;
            if (request.Dto.InstrumentTypeId.GetValueOrDefault() > 0)
            {
                type = await _uow.InstrumentTypes.GetByIdAsync(request.Dto.InstrumentTypeId!.Value);
            }

            if (type is null && !string.IsNullOrWhiteSpace(typeName))
            {
                type = await _uow.InstrumentTypes.GetByNameAsync(typeName);
            }

            if (type is null)
            {
                if (string.IsNullOrWhiteSpace(typeName))
                {
                    return Result<ReceivingRecordDto>.Failure("Vui lòng nhập Loại đàn cho sản phẩm ngoài PO", 400);
                }

                type = await _uow.InstrumentTypes.AddAsync(new InstrumentType
                {
                    TypeName = typeName,
                    Description = "Tạo tự động từ phiếu nhập kho",
                    IsActive = true
                });
            }

            InstrumentModel? model = null;
            if (request.Dto.ModelId.GetValueOrDefault() > 0)
            {
                model = await _uow.InstrumentModels.GetByIdAsync(request.Dto.ModelId!.Value);
            }

            if (model is null && !string.IsNullOrWhiteSpace(modelName))
            {
                var existingModels = await _uow.InstrumentModels.GetByTypeIdAsync(type.InstrumentTypeId);
                model = existingModels.FirstOrDefault(m => string.Equals(m.ModelName.Trim(), modelName, StringComparison.OrdinalIgnoreCase));
            }
            if (model is null)
            {
                if (string.IsNullOrWhiteSpace(modelName))
                {
                    return Result<ReceivingRecordDto>.Failure("Vui lòng nhập Model cho sản phẩm ngoài PO", 400);
                }

                var defaultBrand = (await _uow.Brands.GetAllAsync()).FirstOrDefault();
                model = await _uow.InstrumentModels.AddAsync(new InstrumentModel
                {
                    InstrumentTypeId = type.InstrumentTypeId,
                    BrandId = defaultBrand?.BrandId ?? 1,
                    ModelName = modelName,
                    Description = "Tạo tự động từ phiếu nhập kho",
                    IsActive = true
                });
            }

            if (string.IsNullOrWhiteSpace(instName))
            {
                instName = model.ModelName;
            }

            instrumentTypeId = type.InstrumentTypeId;
            modelId = model.ModelId;
            instrumentName = instName;
            condition = !string.IsNullOrWhiteSpace(request.Dto.Condition) ? request.Dto.Condition.Trim() : "New";
            purchasePrice = request.Dto.PurchaseUnitPrice ?? 0;
            serialNumber = null;
        }

        var receivedAt = request.Dto.ReceivedAt?.ToUniversalTime() ?? DateTime.UtcNow;

        var isSparePart = (request.Dto.IsSparePart ?? false) || (batchItem?.IsSparePart ?? false) || batchItem?.SparePartId != null;
        var entryNotes = request.Dto.Notes?.Trim();
        if (isSparePart && !(entryNotes?.Contains("linh kiện", StringComparison.OrdinalIgnoreCase) ?? false))
        {
            entryNotes = string.IsNullOrWhiteSpace(entryNotes) ? "[Linh kiện]" : $"[Linh kiện] {entryNotes}";
        }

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
                    $"Số serial '{string.Join(", ", duplicates)}' bị trùng lặp trong danh sách sản phẩm nhập", 400);
            }

            var distinctSerials = serials.Distinct(StringComparer.OrdinalIgnoreCase).ToList();
            var existingInventorySerials = await _uow.Instruments.FindExistingSerialNumbersAsync(
                distinctSerials, cancellationToken: cancellationToken);
            var existingReceivingSerials = await _uow.ReceivingInstruments.FindExistingSerialNumbersAsync(
                distinctSerials, cancellationToken: cancellationToken);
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
            var entry = new ReceivingQuantityEntry
            {
                ReceivingRecordId = record.ReceivingRecordId,
                ReceivingRecord = record,
                BatchItemId = batchItem?.BatchItemId,
                InstrumentTypeId = instrumentTypeId,
                ModelId = modelId,
                LocationId = location?.LocationId,
                InstrumentName = instrumentName,
                ContainerName = request.Dto.ContainerName.Trim(),
                Quantity = request.Dto.Quantity,
                PurchaseUnitPrice = request.Dto.PurchaseUnitPrice ?? (batchItem?.ProposedPurchasePrice),
                Notes = entryNotes,
                ReceivedAt = receivedAt,
                CreatedBy = _currentUser.UserId.Value
            };
            await _uow.ReceivingQuantityEntries.AddAsync(entry, ct);

            if (isSparePart)
            {
                var targetSparePartId = request.Dto.SparePartId ?? batchItem?.SparePartId;
                if (targetSparePartId != null && location != null)
                {
                    var sparePart = batchItem?.SparePart ?? await _uow.SpareParts.GetByIdAsync(targetSparePartId.Value, ct);
                    if (sparePart != null)
                    {
                        sparePart.LocationId = location.LocationId;
                        sparePart.UpdatedAt = DateTime.UtcNow;
                        await _uow.SpareParts.UpdateAsync(sparePart, ct);
                    }
                }
            }
            else
            {
                for (var index = 0; index < request.Dto.Quantity; index++)
                {
                    var itemDetail = request.Dto.Items != null && request.Dto.Items.Count > index
                        ? request.Dto.Items[index]
                        : null;

                    var notes = new[]
                    {
                        $"Tên đàn: {instrumentName}",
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
                        InstrumentTypeId = instrumentTypeId,
                        ModelId = modelId,
                        // Khi client gửi kèm chi tiết từng cây đàn thì vị trí của
                        // chính cây đó là chuẩn — null nghĩa là Owner chưa chọn ô.
                        // Chỉ kế thừa vị trí của dòng nhập khi KHÔNG có chi tiết
                        // nào được gửi (luồng PO ghi nhận theo container).
                        LocationId = itemDetail != null
                            ? itemDetail.LocationId
                            : entry.LocationId,
                        SerialNumber = itemDetail?.SerialNumber ?? (index == 0 ? serialNumber : null),
                        Year = itemDetail?.Year,
                        Origin = itemDetail?.Origin,
                        Condition = condition,
                        IsRepairable = itemDetail?.IsRepairable,
                        PurchasePrice = purchasePrice,
                        CurrentCostPrice = purchasePrice,
                        InspectionResult = "Pending",
                        Notes = string.Join("; ", notes.Where(value => !string.IsNullOrWhiteSpace(value)))
                    }, ct);
                }
            }

            await PurchaseOrderReceivingStatus.SynchronizeAsync(
                _uow,
                record);
        }, cancellationToken);

        var hydrated = await _uow.ReceivingRecords.GetByIdWithDetailsAsync(
            request.ReceivingRecordId, cancellationToken);
        return Result<ReceivingRecordDto>.Success(
            PianoBeauty.Application.Features.Receiving.Queries.GetReceivingRecordByIdQueryHandler.MapToDto(hydrated!, null), 201);
    }
}

public sealed class AddReceivingQuantityEntryCommandValidator : AbstractValidator<AddReceivingQuantityEntryCommand>
{
    public AddReceivingQuantityEntryCommandValidator()
    {
        RuleFor(x => x.ReceivingRecordId).GreaterThan(0);
        RuleFor(x => x.Dto.BatchItemId).GreaterThan(0).When(x => x.Dto.BatchItemId.HasValue)
            .WithMessage("Sản phẩm PO không hợp lệ");
        RuleFor(x => x.Dto.InstrumentTypeId).GreaterThan(0)
            .When(x => !x.Dto.BatchItemId.HasValue && x.Dto.IsSparePart != true && string.IsNullOrWhiteSpace(x.Dto.InstrumentTypeName));
        RuleFor(x => x.Dto.ModelId).GreaterThan(0)
            .When(x => !x.Dto.BatchItemId.HasValue && x.Dto.IsSparePart != true && string.IsNullOrWhiteSpace(x.Dto.ModelName));
        RuleFor(x => x.Dto.InstrumentName)
            .NotEmpty().When(x => !x.Dto.BatchItemId.HasValue && x.Dto.IsSparePart != true && string.IsNullOrWhiteSpace(x.Dto.ModelName))
            .MaximumLength(200);
        RuleFor(x => x.Dto.ContainerName)
            .NotEmpty().WithMessage("Tên container/lô nhận không được để trống")
            .MaximumLength(150);
        RuleFor(x => x.Dto.Quantity)
            .GreaterThan(0).WithMessage("Số lượng thực nhận phải lớn hơn 0")
            .LessThanOrEqualTo(10000);
        RuleFor(x => x.Dto.Notes).MaximumLength(1000);
        RuleFor(x => x.Dto.ReceivedAt)
            .LessThanOrEqualTo(DateTime.UtcNow.AddDays(1))
            .When(x => x.Dto.ReceivedAt.HasValue)
            .WithMessage("Thời điểm nhận không được ở tương lai (vượt quá 1 ngày)");
    }
}
