using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Inventory.Queries;

namespace PianoBeauty.Application.Features.Inventory.Commands;

public record UpdateOutboundOrderCommand(long Id, UpdateOutboundOrderDto Dto) : IRequest<Result<OutboundOrderSummaryDto>>;
public record SwapOutboundOrderItemCommand(long OrderId, SwapOutboundOrderItemDto Dto) : IRequest<Result<OutboundOrderDetailDto>>;
public record DeleteOutboundOrderCommand(long Id) : IRequest<Result<bool>>;

public sealed class UpdateOutboundOrderCommandHandler : IRequestHandler<UpdateOutboundOrderCommand, Result<OutboundOrderSummaryDto>>
{
    private readonly IUnitOfWork _uow;
    public UpdateOutboundOrderCommandHandler(IUnitOfWork uow) => _uow = uow;

    public async Task<Result<OutboundOrderSummaryDto>> Handle(UpdateOutboundOrderCommand request, CancellationToken cancellationToken)
    {
        var order = await _uow.OutboundOrders.GetByIdAsync(request.Id, cancellationToken);
        if (order is null) return Result<OutboundOrderSummaryDto>.Failure("Không tìm thấy đơn xuất kho", 404);
        var code = request.Dto.OrderCode.Trim();
        if (await _uow.OutboundOrders.CodeExistsAsync(code, request.Id, cancellationToken))
            return Result<OutboundOrderSummaryDto>.Failure("Mã phiếu xuất đã tồn tại", 409);

        var oldStatus = order.Status;
        var newStatus = request.Dto.Status.Trim();

        order.OrderCode = code;
        order.OutboundDate = request.Dto.OutboundDate;
        order.Status = newStatus;
        order.Remarks = request.Dto.Remarks?.Trim();

        var now = DateTime.UtcNow;
        var actor = order.AssignedTo ?? order.CreatedBy;

        if (request.Dto.Items is not null && request.Dto.Items.Count > 0)
        {
            foreach (var itemDto in request.Dto.Items)
            {
                var item = order.Items.FirstOrDefault(i => i.OutboundOrderItemId == itemDto.OutboundOrderItemId);
                if (item is not null)
                {
                    item.Status = itemDto.Status;
                    item.Notes = itemDto.Notes;
                }
            }
        }

        var instrumentsToAdd = new List<PianoBeauty.Domain.Entities.Instrument>();
        var itemsToRemove = new List<PianoBeauty.Domain.Entities.OutboundOrderItem>();

        if (request.Dto.InstrumentIds is not null)
        {
            var newIds = request.Dto.InstrumentIds.Distinct().ToList();
            var currentIds = order.Items.Select(x => x.InstrumentId).ToList();

            var idsToRemove = currentIds.Except(newIds).ToList();
            var idsToAdd = newIds.Except(currentIds).ToList();

            foreach (var id in idsToRemove)
            {
                var item = order.Items.First(x => x.InstrumentId == id);
                itemsToRemove.Add(item);
            }

            foreach (var id in idsToAdd)
            {
                var instrument = await _uow.Instruments.GetByIdAsync(id);
                if (instrument is null) return Result<OutboundOrderSummaryDto>.Failure($"Không tìm thấy nhạc cụ ID {id}", 404);
                if (instrument.Status != "Available" || instrument.WarehouseId is null || instrument.LocationId is null)
                    return Result<OutboundOrderSummaryDto>.Failure($"Nhạc cụ '{instrument.InventoryNumber}' không sẵn sàng để xuất kho", 409);
                
                var condition = instrument.Condition?.Trim().ToLowerInvariant() ?? "";
                var allowedConditions = new[] { "new", "mới", "repaired", "đã sửa chữa" };
                if (!allowedConditions.Contains(condition))
                    return Result<OutboundOrderSummaryDto>.Failure($"Chỉ được phép chọn đàn Mới (New) hoặc Đã sửa chữa (Repaired). Nhạc cụ '{instrument.InventoryNumber}' là đàn cũ ({instrument.Condition}).", 400);

                instrumentsToAdd.Add(instrument);
            }
        }

        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            if (request.Dto.InstrumentIds is not null)
            {
                foreach (var item in itemsToRemove)
                {
                    order.Items.Remove(item);
                    var instrument = item.Instrument ?? await _uow.Instruments.GetByIdAsync(item.InstrumentId);
                    if (instrument is not null && string.Equals(instrument.Status, "Reserved", StringComparison.OrdinalIgnoreCase))
                    {
                        instrument.Status = "Available";
                        instrument.UpdatedAt = now;
                        await _uow.Instruments.UpdateAsync(instrument, ct);
                    }
                }

                foreach (var instrument in instrumentsToAdd)
                {
                    order.Items.Add(new PianoBeauty.Domain.Entities.OutboundOrderItem
                    {
                        InstrumentId = instrument.InstrumentId,
                        FromWarehouseId = instrument.WarehouseId!.Value,
                        FromLocationId = instrument.LocationId!.Value
                    });
                    instrument.Status = "Reserved";
                    instrument.UpdatedAt = now;
                    await _uow.Instruments.UpdateAsync(instrument, ct);
                }
            }

            if (string.Equals(newStatus, "Completed", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(oldStatus, "Completed", StringComparison.OrdinalIgnoreCase))
            {
                foreach (var item in order.Items)
                {
                    if (item.ReplacedByItemId.HasValue) continue;
                    var instrument = item.Instrument ?? await _uow.Instruments.GetByIdAsync(item.InstrumentId);
                    if (instrument is not null && !string.Equals(instrument.Status, "Sold", StringComparison.OrdinalIgnoreCase) && !string.Equals(instrument.Status, "Lost", StringComparison.OrdinalIgnoreCase))
                    {
                        var itemStatus = item.Status?.Trim().ToLowerInvariant();

                        if (itemStatus == "missing" || itemStatus == "thiếu" || itemStatus == "bị mất" || itemStatus == "lost")
                        {
                            // Missing / Lost instrument during outbound inspection
                            instrument.Status = "Lost";
                            instrument.WarehouseId = null;
                            instrument.LocationId = null;
                            var noteText = string.IsNullOrWhiteSpace(item.Notes)
                                ? "Bị mất / thất thoát khi kiểm xuất kho"
                                : $"Bị mất khi kiểm xuất kho: {item.Notes.Trim()}";

                            instrument.Notes = string.IsNullOrWhiteSpace(instrument.Notes)
                                ? noteText
                                : $"{instrument.Notes}\n[{now:dd/MM/yyyy HH:mm}] {noteText}";
                            instrument.UpdatedAt = now;

                            var tx = await _uow.InventoryTransactions.AddAsync(new PianoBeauty.Domain.Entities.InventoryTransaction
                            {
                                InstrumentId = instrument.InstrumentId,
                                TransactionType = "Loss",
                                FromWarehouseId = item.FromWarehouseId,
                                FromLocationId = item.FromLocationId,
                                ToWarehouseId = null,
                                ToLocationId = null,
                                ReferenceType = order.OrderCode,
                                ReferenceId = order.OutboundOrderId,
                                PerformedBy = actor,
                                TransactionDate = now,
                                Notes = noteText
                            }, ct);

                            item.InventoryTransactionId = tx.InventoryTransactionId;
                            await _uow.Instruments.UpdateAsync(instrument, ct);
                        }
                        else if (itemStatus == "damaged" || itemStatus == "hư hỏng")
                        {
                            // Damaged instrument: update condition (from New/Mới -> Used/Cũ)
                            if (string.IsNullOrWhiteSpace(instrument.Condition) ||
                                string.Equals(instrument.Condition.Trim(), "New", StringComparison.OrdinalIgnoreCase) ||
                                string.Equals(instrument.Condition.Trim(), "NEW", StringComparison.OrdinalIgnoreCase) ||
                                string.Equals(instrument.Condition.Trim(), "Mới", StringComparison.OrdinalIgnoreCase) ||
                                string.Equals(instrument.Condition.Trim(), "Tốt", StringComparison.OrdinalIgnoreCase))
                            {
                                instrument.Condition = "Used";
                            }

                            instrument.Status = "Sold";
                            instrument.WarehouseId = null;
                            instrument.LocationId = null;
                            var noteText = string.IsNullOrWhiteSpace(item.Notes)
                                ? "Hư hỏng khi kiểm xuất kho (Đã chuyển condition sang Used)"
                                : $"Hư hỏng khi kiểm xuất kho: {item.Notes.Trim()}";

                            instrument.Notes = string.IsNullOrWhiteSpace(instrument.Notes)
                                ? noteText
                                : $"{instrument.Notes}\n[{now:dd/MM/yyyy HH:mm}] {noteText}";
                            instrument.UpdatedAt = now;

                            var tx = await _uow.InventoryTransactions.AddAsync(new PianoBeauty.Domain.Entities.InventoryTransaction
                            {
                                InstrumentId = instrument.InstrumentId,
                                TransactionType = "Outbound",
                                FromWarehouseId = item.FromWarehouseId,
                                FromLocationId = item.FromLocationId,
                                ToWarehouseId = null,
                                ToLocationId = null,
                                ReferenceType = order.OrderCode,
                                ReferenceId = order.OutboundOrderId,
                                PerformedBy = actor,
                                TransactionDate = now,
                                Notes = noteText
                            }, ct);

                            item.InventoryTransactionId = tx.InventoryTransactionId;
                            await _uow.Instruments.UpdateAsync(instrument, ct);
                        }
                        else
                        {
                            // Standard item export
                            instrument.Status = "Sold";
                            instrument.WarehouseId = null;
                            instrument.LocationId = null;
                            if (!string.IsNullOrWhiteSpace(item.Notes))
                            {
                                instrument.Notes = string.IsNullOrWhiteSpace(instrument.Notes)
                                    ? item.Notes.Trim()
                                    : $"{instrument.Notes}\n[{now:dd/MM/yyyy HH:mm}] {item.Notes.Trim()}";
                            }
                            instrument.UpdatedAt = now;

                            var tx = await _uow.InventoryTransactions.AddAsync(new PianoBeauty.Domain.Entities.InventoryTransaction
                            {
                                InstrumentId = instrument.InstrumentId,
                                TransactionType = "Outbound",
                                FromWarehouseId = item.FromWarehouseId,
                                FromLocationId = item.FromLocationId,
                                ToWarehouseId = null,
                                ToLocationId = null,
                                ReferenceType = order.OrderCode,
                                ReferenceId = order.OutboundOrderId,
                                PerformedBy = actor,
                                TransactionDate = now,
                                Notes = order.Remarks
                            }, ct);

                            item.InventoryTransactionId = tx.InventoryTransactionId;
                            await _uow.Instruments.UpdateAsync(instrument, ct);
                        }
                    }
                }
            }
            else if (string.Equals(newStatus, "Cancelled", StringComparison.OrdinalIgnoreCase) &&
                     !string.Equals(oldStatus, "Cancelled", StringComparison.OrdinalIgnoreCase))
            {
                foreach (var item in order.Items)
                {
                    if (item.ReplacedByItemId.HasValue) continue;
                    var instrument = item.Instrument ?? await _uow.Instruments.GetByIdAsync(item.InstrumentId);
                    if (instrument is not null && string.Equals(instrument.Status, "Reserved", StringComparison.OrdinalIgnoreCase))
                    {
                        instrument.Status = "Available";
                        instrument.UpdatedAt = now;
                        await _uow.Instruments.UpdateAsync(instrument, ct);
                    }
                }
            }

            await _uow.OutboundOrders.UpdateAsync(order, ct);
            await _uow.SaveChangesAsync(ct);
        }, cancellationToken);

        return Result<OutboundOrderSummaryDto>.Success(GetOutboundOrdersQueryHandler.Map(order));
    }
}

public sealed class DeleteOutboundOrderCommandHandler : IRequestHandler<DeleteOutboundOrderCommand, Result<bool>>
{
    private readonly IUnitOfWork _uow;
    public DeleteOutboundOrderCommandHandler(IUnitOfWork uow) => _uow = uow;

    public async Task<Result<bool>> Handle(DeleteOutboundOrderCommand request, CancellationToken cancellationToken)
    {
        var order = await _uow.OutboundOrders.GetByIdAsync(request.Id, cancellationToken);
        if (order is null) return Result<bool>.Failure("Không tìm thấy đơn xuất kho", 404);

        var now = DateTime.UtcNow;
        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            if (!string.Equals(order.Status, "Completed", StringComparison.OrdinalIgnoreCase))
            {
                foreach (var item in order.Items)
                {
                    var instrument = item.Instrument ?? await _uow.Instruments.GetByIdAsync(item.InstrumentId);
                    if (instrument is not null && string.Equals(instrument.Status, "Reserved", StringComparison.OrdinalIgnoreCase))
                    {
                        instrument.Status = "Available";
                        instrument.UpdatedAt = now;
                        await _uow.Instruments.UpdateAsync(instrument, ct);
                    }
                }
            }
            order.Status = "Deleted";
            await _uow.OutboundOrders.UpdateAsync(order, ct);
            await _uow.SaveChangesAsync(ct);
        }, cancellationToken);

        return Result<bool>.Success(true);
    }
}

public sealed class SwapOutboundOrderItemCommandHandler : IRequestHandler<SwapOutboundOrderItemCommand, Result<OutboundOrderDetailDto>>
{
    private readonly IUnitOfWork _uow;
    public SwapOutboundOrderItemCommandHandler(IUnitOfWork uow) => _uow = uow;

    public async Task<Result<OutboundOrderDetailDto>> Handle(SwapOutboundOrderItemCommand request, CancellationToken cancellationToken)
    {
        var order = await _uow.OutboundOrders.GetByIdAsync(request.OrderId, cancellationToken);
        if (order is null) return Result<OutboundOrderDetailDto>.Failure("Không tìm thấy đơn xuất kho", 404);

        if (string.Equals(order.Status, "Completed", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(order.Status, "Cancelled", StringComparison.OrdinalIgnoreCase))
        {
            return Result<OutboundOrderDetailDto>.Failure("Không thể đổi nhạc cụ khi đơn xuất kho đã kết thúc (Đã xuất hoặc Đã hủy)", 400);
        }

        var targetItem = order.Items.FirstOrDefault(x => x.OutboundOrderItemId == request.Dto.TargetItemId);
        if (targetItem is null)
            return Result<OutboundOrderDetailDto>.Failure("Không tìm thấy sản phẩm cần đổi trong đơn xuất kho này", 404);

        if (targetItem.ReplacedByItemId.HasValue)
            return Result<OutboundOrderDetailDto>.Failure("Sản phẩm này đã được thay thế trước đó rồi", 400);

        var replacementInstrument = await _uow.Instruments.GetByIdAsync(request.Dto.ReplacementInstrumentId);
        if (replacementInstrument is null)
            return Result<OutboundOrderDetailDto>.Failure("Không tìm thấy nhạc cụ thay thế", 404);

        if (replacementInstrument.Status != "Available" || replacementInstrument.WarehouseId is null || replacementInstrument.LocationId is null)
            return Result<OutboundOrderDetailDto>.Failure($"Nhạc cụ '{replacementInstrument.InventoryNumber}' không sẵn sàng trong kho", 409);

        // Chỉ được chọn đàn NEW hoặc REPAIRED, không được đổi đàn CŨ (Used)
        var condition = replacementInstrument.Condition?.Trim().ToLowerInvariant() ?? "";
        var allowedConditions = new[] { "new", "mới", "repaired", "đã sửa chữa" };
        if (!allowedConditions.Contains(condition))
        {
            return Result<OutboundOrderDetailDto>.Failure($"Chỉ được phép đổi sang đàn Mới (New) hoặc Đã sửa chữa (Repaired). Nhạc cụ '{replacementInstrument.InventoryNumber}' là đàn cũ ({replacementInstrument.Condition}).", 400);
        }

        var now = DateTime.UtcNow;
        var actor = order.AssignedTo ?? order.CreatedBy;

        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            var targetInstrument = targetItem.Instrument ?? await _uow.Instruments.GetByIdAsync(targetItem.InstrumentId);

            var targetStatus = targetItem.Status?.Trim().ToLowerInvariant();
            if (targetStatus == "missing" || targetStatus == "thiếu" || targetStatus == "bị mất" || targetStatus == "lost")
            {
                if (targetInstrument is not null)
                {
                    targetInstrument.Status = "Lost";
                    targetInstrument.WarehouseId = null;
                    targetInstrument.LocationId = null;
                    var noteText = string.IsNullOrWhiteSpace(request.Dto.Reason)
                        ? "Bị mất khi kiểm xuất kho (Đã đổi cây đàn khác)"
                        : $"Bị mất khi kiểm xuất kho: {request.Dto.Reason.Trim()} (Đã đổi cây đàn khác)";
                    targetInstrument.Notes = string.IsNullOrWhiteSpace(targetInstrument.Notes)
                        ? noteText
                        : $"{targetInstrument.Notes}\n[{now:dd/MM/yyyy HH:mm}] {noteText}";
                    targetInstrument.UpdatedAt = now;

                    var tx = await _uow.InventoryTransactions.AddAsync(new PianoBeauty.Domain.Entities.InventoryTransaction
                    {
                        InstrumentId = targetInstrument.InstrumentId,
                        TransactionType = "Loss",
                        FromWarehouseId = targetItem.FromWarehouseId,
                        FromLocationId = targetItem.FromLocationId,
                        ToWarehouseId = null,
                        ToLocationId = null,
                        ReferenceType = order.OrderCode,
                        ReferenceId = order.OutboundOrderId,
                        PerformedBy = actor,
                        TransactionDate = now,
                        Notes = noteText
                    }, ct);
                    targetItem.InventoryTransactionId = tx.InventoryTransactionId;
                    await _uow.Instruments.UpdateAsync(targetInstrument, ct);
                }
            }
            else
            {
                if (targetInstrument is not null)
                {
                    targetInstrument.Condition = "Used";
                    targetInstrument.Status = "Available";
                    var noteText = string.IsNullOrWhiteSpace(request.Dto.Reason)
                        ? "Hư hỏng khi kiểm xuất kho (Đã chuyển sang Used và đổi đàn khác)"
                        : $"Hư hỏng khi kiểm xuất kho: {request.Dto.Reason.Trim()} (Đã chuyển sang Used và đổi đàn khác)";
                    targetInstrument.Notes = string.IsNullOrWhiteSpace(targetInstrument.Notes)
                        ? noteText
                        : $"{targetInstrument.Notes}\n[{now:dd/MM/yyyy HH:mm}] {noteText}";
                    targetInstrument.UpdatedAt = now;
                    await _uow.Instruments.UpdateAsync(targetInstrument, ct);
                }
            }

            if (!string.IsNullOrWhiteSpace(request.Dto.Reason))
            {
                targetItem.Notes = request.Dto.Reason.Trim();
            }

            var newItem = new PianoBeauty.Domain.Entities.OutboundOrderItem
            {
                OutboundOrderId = order.OutboundOrderId,
                InstrumentId = replacementInstrument.InstrumentId,
                FromWarehouseId = replacementInstrument.WarehouseId!.Value,
                FromLocationId = replacementInstrument.LocationId!.Value,
                Status = "pass",
                Notes = $"Đổi thay thế cho {targetInstrument?.InventoryNumber ?? $"#{targetItem.OutboundOrderItemId}"}"
            };
            order.Items.Add(newItem);

            replacementInstrument.Status = "Reserved";
            replacementInstrument.UpdatedAt = now;
            await _uow.Instruments.UpdateAsync(replacementInstrument, ct);

            await _uow.SaveChangesAsync(ct);

            targetItem.ReplacedByItemId = newItem.OutboundOrderItemId;

            var swapLog = $"[ĐỔI NHẠC CỤ - {now:dd/MM/yyyy HH:mm}]: Đã đổi nhạc cụ {targetInstrument?.InventoryNumber} (Serial: {targetInstrument?.SerialNumber ?? "—"}) sang {replacementInstrument.InventoryNumber} (Serial: {replacementInstrument.SerialNumber ?? "—"}).";
            order.Remarks = string.IsNullOrWhiteSpace(order.Remarks) ? swapLog : $"{order.Remarks}\n{swapLog}";
            if (order.Remarks.Length > 3900)
            {
                order.Remarks = order.Remarks[^3900..];
            }

            order.Status = "Inspected";
            await _uow.OutboundOrders.UpdateAsync(order, ct);
            await _uow.SaveChangesAsync(ct);
        }, cancellationToken);

        var refreshed = await _uow.OutboundOrders.GetByIdAsync(order.OutboundOrderId, cancellationToken);
        var allDtos = (refreshed ?? order).Items.Select(item => new OutboundOrderItemDto
        {
            OutboundOrderItemId = item.OutboundOrderItemId,
            InstrumentId = item.InstrumentId,
            InventoryNumber = item.Instrument?.InventoryNumber ?? "",
            SerialNumber = item.Instrument?.SerialNumber,
            Condition = item.Instrument?.Condition,
            FromWarehouseId = item.FromWarehouseId,
            FromLocationId = item.FromLocationId,
            InventoryTransactionId = item.InventoryTransactionId,
            Status = item.Status,
            Notes = item.Notes,
            ReplacedByItemId = item.ReplacedByItemId
        }).ToList();

        var dtoMap = allDtos.ToDictionary(x => x.OutboundOrderItemId);
        foreach (var dto in allDtos)
        {
            if (dto.ReplacedByItemId.HasValue && dtoMap.TryGetValue(dto.ReplacedByItemId.Value, out var parent))
            {
                parent.ReplacementHistory.Add(dto);
            }
        }

        var activeDtos = allDtos.Where(x => x.ReplacedByItemId == null).ToList();

        return Result<OutboundOrderDetailDto>.Success(new OutboundOrderDetailDto
        {
            OutboundOrderId = order.OutboundOrderId,
            OrderCode = order.OrderCode,
            OutboundDate = order.OutboundDate,
            Status = order.Status,
            Remarks = order.Remarks,
            ItemCount = activeDtos.Count > 0 ? activeDtos.Count : order.Items.Count,
            CreatedBy = order.CreatedBy,
            CreatedAt = order.CreatedAt,
            UpdatedAt = order.UpdatedAt,
            AssignedTo = order.AssignedTo,
            AssignedStaffName = order.AssignedStaff?.FullName ?? order.AssignedStaff?.Username,
            Items = activeDtos.ToArray(),
            AllItems = allDtos.ToArray()
        });
    }
}

public sealed class SwapOutboundOrderItemCommandValidator : AbstractValidator<SwapOutboundOrderItemCommand>
{
    public SwapOutboundOrderItemCommandValidator()
    {
        RuleFor(x => x.OrderId).GreaterThan(0);
        RuleFor(x => x.Dto.TargetItemId).GreaterThan(0);
        RuleFor(x => x.Dto.ReplacementInstrumentId).GreaterThan(0);
        RuleFor(x => x.Dto.Reason).MaximumLength(500);
    }
}

public sealed class UpdateOutboundOrderCommandValidator : AbstractValidator<UpdateOutboundOrderCommand>
{
    private static readonly string[] Statuses = ["Draft", "Assigned", "Picking", "Inspected", "Completed", "Cancelled"];
    public UpdateOutboundOrderCommandValidator()
    {
        RuleFor(x => x.Id).GreaterThan(0);
        RuleFor(x => x.Dto.OrderCode).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Dto.OutboundDate).NotEmpty();
        RuleFor(x => x.Dto.Status).Must(status => Statuses.Contains(status, StringComparer.OrdinalIgnoreCase));
        RuleFor(x => x.Dto.Remarks).MaximumLength(4000);
    }
}
