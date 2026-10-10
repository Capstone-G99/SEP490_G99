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
            return Result<ReceivingRecordDto>.Failure("Chưa đăng nhập", 401);

        var record = await _uow.ReceivingRecords.GetByIdWithDetailsAsync(
            request.ReceivingRecordId, cancellationToken);
        if (record is null)
            return Result<ReceivingRecordDto>.Failure("Không tìm thấy phiếu nhập", 404);

        if (record.Status is not ("Draft" or "Inspecting"))
            return Result<ReceivingRecordDto>.Failure("Phiếu nhập không còn ở trạng thái kiểm hàng", 409);

        WarehouseLocation? location = null;
        if (request.Dto.LocationId.HasValue)
        {
            location = await _uow.WarehouseLocations.GetByIdWithWarehouseAsync(request.Dto.LocationId.Value);
            if (location is null || location.WarehouseId != record.WarehouseId || !location.IsActive)
                return Result<ReceivingRecordDto>.Failure("Vị trí lưu kho không hợp lệ hoặc không thuộc kho nhập", 400);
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
                return Result<ReceivingRecordDto>.Failure("Sản phẩm không thuộc PO của phiếu nhập này", 404);

            instrumentTypeId = batchItem.InstrumentTypeId;
            modelId = batchItem.ModelId;
            instrumentName = batchItem.InstrumentName ?? batchItem.InstrumentModel?.ModelName ?? "Sản phẩm PO";
            condition = batchItem.Condition;
            purchasePrice = batchItem.ProposedPurchasePrice;
            serialNumber = batchItem.SerialNumber;
        }
        else
        {
            var typeName = request.Dto.InstrumentTypeName?.Trim();
            var modelName = request.Dto.ModelName?.Trim();
            var instName = request.Dto.InstrumentName?.Trim();

            if (string.IsNullOrWhiteSpace(instName))
                instName = modelName;

            InstrumentType? type = null;
            if (request.Dto.InstrumentTypeId.GetValueOrDefault() > 0)
                type = await _uow.InstrumentTypes.GetByIdAsync(request.Dto.InstrumentTypeId!.Value);
            if (type is null && !string.IsNullOrWhiteSpace(typeName))
                type = await _uow.InstrumentTypes.GetByNameAsync(typeName);
            if (type is null)
            {
                if (string.IsNullOrWhiteSpace(typeName))
                    return Result<ReceivingRecordDto>.Failure("Vui lòng nhập Loại đàn cho sản phẩm ngoài PO", 400);
                type = await _uow.InstrumentTypes.AddAsync(new InstrumentType
                {
                    TypeName = typeName,
                    Description = "Tạo tự động từ phiếu nhập kho",
                    IsActive = true
                });
            }

            InstrumentModel? model = null;
            if (request.Dto.ModelId.GetValueOrDefault() > 0)
                model = await _uow.InstrumentModels.GetByIdAsync(request.Dto.ModelId!.Value);
            if (model is null && !string.IsNullOrWhiteSpace(modelName))
            {
                var existingModels = await _uow.InstrumentModels.GetByTypeIdAsync(type.InstrumentTypeId);
                model = existingModels.FirstOrDefault(m => string.Equals(m.ModelName.Trim(), modelName, StringComparison.OrdinalIgnoreCase));
            }
            if (model is null)
            {
                if (string.IsNullOrWhiteSpace(modelName))
                    return Result<ReceivingRecordDto>.Failure("Vui lòng nhập Model cho sản phẩm ngoài PO", 400);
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
                instName = model.ModelName;

            instrumentTypeId = type.InstrumentTypeId;
            modelId = model.ModelId;
            instrumentName = instName;
            condition = "New";
            purchasePrice = 0;
            serialNumber = null;
        }

        var receivedAt = request.Dto.ReceivedAt?.ToUniversalTime() ?? DateTime.UtcNow;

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
                Notes = request.Dto.Notes?.Trim(),
                ReceivedAt = receivedAt,
                CreatedBy = _currentUser.UserId.Value
            };
            await _uow.ReceivingQuantityEntries.AddAsync(entry, ct);

            if (batchItem?.SparePartId != null && location != null)
            {
                var sparePart = await _uow.SpareParts.GetByIdAsync(batchItem.SparePartId.Value, ct);
                if (sparePart != null)
                {
                    sparePart.LocationId = location.LocationId;
                    sparePart.UpdatedAt = DateTime.UtcNow;
                    await _uow.SpareParts.UpdateAsync(sparePart, ct);
                }
            }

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
                    request.Dto.Notes
                };

                await _uow.ReceivingInstruments.AddAsync(new ReceivingInstrument
                {
                    ReceivingRecordId = record.ReceivingRecordId,
                    InstrumentTypeId = instrumentTypeId,
                    ModelId = modelId,
                    LocationId = itemDetail?.LocationId ?? entry.LocationId,
                    SerialNumber = itemDetail?.SerialNumber ?? (index == 0 ? serialNumber : null),
                    Year = itemDetail?.Year,
                    Origin = itemDetail?.Origin,
                    Condition = condition,
                    PurchasePrice = purchasePrice,
                    CurrentCostPrice = purchasePrice,
                    InspectionResult = "Pending",
                    Notes = string.Join("; ", notes.Where(value => !string.IsNullOrWhiteSpace(value)))
                }, ct);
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
        RuleFor(x => x.Dto.InstrumentTypeId).GreaterThan(0).When(x => !x.Dto.BatchItemId.HasValue);
        RuleFor(x => x.Dto.ModelId).GreaterThan(0).When(x => !x.Dto.BatchItemId.HasValue);
        RuleFor(x => x.Dto.InstrumentName)
            .NotEmpty().When(x => !x.Dto.BatchItemId.HasValue)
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
