using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;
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
            return Result<ReceivingRecordDto>.Failure("Chưa đăng nhập", 401);

        var record = await _uow.ReceivingRecords.GetByIdWithDetailsAsync(
            request.ReceivingRecordId, cancellationToken);
        if (record is null)
            return Result<ReceivingRecordDto>.Failure("Không tìm thấy phiếu nhập", 404);

        if (record.Status is not ("Draft" or "Inspecting"))
            return Result<ReceivingRecordDto>.Failure("Phiếu nhập không còn ở trạng thái kiểm hàng", 409);

        var entry = record.QuantityEntries.FirstOrDefault(e => e.ReceivingQuantityEntryId == request.EntryId);
        if (entry is null)
            return Result<ReceivingRecordDto>.Failure("Không tìm thấy đợt thực nhận", 404);

        var oldQuantity = entry.Quantity;
        var newQuantity = request.Dto.Quantity;
        var delta = newQuantity - oldQuantity;

        var receivedAt = request.Dto.ReceivedAt?.ToUniversalTime() ?? entry.ReceivedAt;

        WarehouseLocation? location = null;
        if (request.Dto.LocationId.HasValue)
        {
            location = await _uow.WarehouseLocations.GetByIdWithWarehouseAsync(request.Dto.LocationId.Value);
            if (location is null || location.WarehouseId != record.WarehouseId || !location.IsActive)
                return Result<ReceivingRecordDto>.Failure("Vị trí lưu kho không hợp lệ hoặc không thuộc kho nhập", 400);
        }

        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            entry.ContainerName = request.Dto.ContainerName.Trim();
            entry.Quantity = newQuantity;
            entry.LocationId = location?.LocationId;
            entry.Notes = request.Dto.Notes?.Trim();
            entry.ReceivedAt = receivedAt;

            await _uow.ReceivingQuantityEntries.UpdateAsync(entry, ct);

            if (entry.BatchItemId.HasValue && location != null)
            {
                var batchItem = record.Batch?.BatchItems.FirstOrDefault(i => i.BatchItemId == entry.BatchItemId.Value);
                if (batchItem?.SparePartId != null)
                {
                    var sparePart = await _uow.SpareParts.GetByIdAsync(batchItem.SparePartId.Value, ct);
                    if (sparePart != null)
                    {
                        sparePart.LocationId = location.LocationId;
                        sparePart.UpdatedAt = DateTime.UtcNow;
                        await _uow.SpareParts.UpdateAsync(sparePart, ct);
                    }
                }
            }

            // Synchronize instruments
            if (delta > 0)
            {
                BatchItem? batchItem = null;
                if (entry.BatchItemId.HasValue)
                {
                    batchItem = record.Batch?.BatchItems.FirstOrDefault(i => i.BatchItemId == entry.BatchItemId.Value);
                }

                for (var index = 0; index < delta; index++)
                {
                    var notes = new[]
                    {
                        $"Tên đàn: {entry.InstrumentName}",
                        batchItem is null ? "Sản phẩm giao ngoài PO" : null,
                        $"Container: {entry.ContainerName}",
                        request.Dto.Notes
                    };

                    await _uow.ReceivingInstruments.AddAsync(new ReceivingInstrument
                    {
                        ReceivingRecordId = record.ReceivingRecordId,
                        InstrumentTypeId = entry.InstrumentTypeId,
                        ModelId = entry.ModelId,
                        LocationId = entry.LocationId,
                        SerialNumber = null,
                        Condition = batchItem?.Condition ?? "New",
                        PurchasePrice = batchItem?.ProposedPurchasePrice ?? 0,
                        CurrentCostPrice = batchItem?.ProposedPurchasePrice ?? 0,
                        InspectionResult = "Pending",
                        Notes = string.Join("; ", notes.Where(v => !string.IsNullOrWhiteSpace(v)))
                    }, ct);
                }
            }
            else if (delta < 0)
            {
                var removeCount = Math.Abs(delta);
                var pendingInstruments = record.Instruments
                    .Where(i => i.InstrumentTypeId == entry.InstrumentTypeId &&
                                i.ModelId == entry.ModelId &&
                                i.InspectionResult == "Pending")
                    .Take(removeCount)
                    .ToList();

                if (pendingInstruments.Count > 0)
                {
                    await _uow.ReceivingInstruments.RemoveRangeAsync(pendingInstruments, ct);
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

