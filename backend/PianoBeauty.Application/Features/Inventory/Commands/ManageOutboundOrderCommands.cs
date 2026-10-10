using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Inventory.Queries;

namespace PianoBeauty.Application.Features.Inventory.Commands;

public record UpdateOutboundOrderCommand(long Id, UpdateOutboundOrderDto Dto) : IRequest<Result<OutboundOrderSummaryDto>>;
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

public sealed class UpdateOutboundOrderCommandValidator : AbstractValidator<UpdateOutboundOrderCommand>
{
    private static readonly string[] Statuses = ["Draft", "Assigned", "Picking", "Inspected", "Completed", "Cancelled"];
    public UpdateOutboundOrderCommandValidator()
    {
        RuleFor(x => x.Id).GreaterThan(0);
        RuleFor(x => x.Dto.OrderCode).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Dto.OutboundDate).NotEmpty();
        RuleFor(x => x.Dto.Status).Must(status => Statuses.Contains(status, StringComparer.OrdinalIgnoreCase));
        RuleFor(x => x.Dto.Remarks).MaximumLength(1000);
    }
}
