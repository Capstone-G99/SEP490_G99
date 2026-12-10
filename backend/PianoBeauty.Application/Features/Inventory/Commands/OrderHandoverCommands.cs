using PianoBeauty.Domain;
using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using MediatR;
using FluentValidation;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Inventory.Commands;

public record CreateOrderHandoverCommand(CreateOrderHandoverDto Dto) : IRequest<Result<OrderHandoverSummaryDto>>;
public record UpdateOrderHandoverCommand(long Id, UpdateOrderHandoverDto Dto) : IRequest<Result<OrderHandoverSummaryDto>>;
public record CancelOrderHandoverCommand(long Id, string? Reason = null) : IRequest<Result<bool>>;
public record FinalizeOrderHandoverCommand(long Id) : IRequest<Result<bool>>;

public sealed class CreateOrderHandoverCommandHandler : IRequestHandler<CreateOrderHandoverCommand, Result<OrderHandoverSummaryDto>>
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;
    private readonly IUserRepository _users;

    public CreateOrderHandoverCommandHandler(IUnitOfWork uow, ICurrentUserService currentUser, IUserRepository users)
    {
        _uow = uow;
        _currentUser = currentUser;
        _users = users;
    }

    public async Task<Result<OrderHandoverSummaryDto>> Handle(CreateOrderHandoverCommand request, CancellationToken cancellationToken)
    {
        if (!_currentUser.IsAuthenticated || !_currentUser.UserId.HasValue)
            return Result<OrderHandoverSummaryDto>.Failure("Chưa đăng nhập", 401);

        var code = request.Dto.HandoverCode?.Trim();
        var generateCode = string.IsNullOrWhiteSpace(code);
        if (string.IsNullOrWhiteSpace(code))
        {
            code = BusinessDocumentCode.Create("BG");
        }

        if (await _uow.OutboundOrders.CodeExistsAsync($"PXK-{code}", cancellationToken: cancellationToken))
            return Result<OrderHandoverSummaryDto>.Failure($"Mã đơn bàn giao '{code}' đã tồn tại", 409);

        if (request.Dto.Items == null || request.Dto.Items.Count == 0)
            return Result<OrderHandoverSummaryDto>.Failure("Đơn bàn giao phải có ít nhất 1 sản phẩm", 400);

        if (request.Dto.Items.Any(item => item.InstrumentId.HasValue == item.AccessoryId.HasValue || item.Quantity < 1))
            return Result<OrderHandoverSummaryDto>.Failure("Mỗi dòng phải chọn đúng một đàn hoặc phụ kiện với số lượng hợp lệ", 400);
        if (request.Dto.Items.Any(item => item.InstrumentId.HasValue && item.InstrumentId.Value <= 0))
            return Result<OrderHandoverSummaryDto>.Failure("Mã nhạc cụ không hợp lệ", 400);
        var instrumentIds = request.Dto.Items.Where(x => x.InstrumentId.HasValue).Select(x => x.InstrumentId!.Value).Distinct().ToList();
        var instruments = new List<Instrument>();

        foreach (var id in instrumentIds)
        {
            var inst = await _uow.Instruments.GetByIdAsync(id);
            if (inst == null)
                return Result<OrderHandoverSummaryDto>.Failure($"Không tìm thấy nhạc cụ ID {id}", 404);
            if (inst.Status is "Reserved" or "Dispatching" or "Sold" or "Lost" or "Scrapped")
                return Result<OrderHandoverSummaryDto>.Failure($"Nhạc cụ ID {id} không còn khả dụng để xuất kho.", 409);
            instruments.Add(inst);
        }
        var accessoryRequests = request.Dto.Items.Where(item => item.AccessoryId.HasValue)
            .GroupBy(item => item.AccessoryId!.Value)
            .Select(group => new { AccessoryId = group.Key, Quantity = group.Sum(item => item.Quantity), Items = group.ToList() }).ToList();
        var accessories = new List<Accessory>();
        foreach (var requestItem in accessoryRequests)
        {
            var accessory = await _uow.Accessories.GetByIdAsync(requestItem.AccessoryId, cancellationToken);
            if (accessory is null) return Result<OrderHandoverSummaryDto>.Failure($"Không tìm thấy phụ kiện ID {requestItem.AccessoryId}", 404);
            if (accessory.StockQuantity < requestItem.Quantity)
                return Result<OrderHandoverSummaryDto>.Failure($"Phụ kiện '{accessory.AccessoryName}' chỉ còn {accessory.StockQuantity} {accessory.Unit}.", 409);
            accessories.Add(accessory);
        }

        var now = DateTime.UtcNow;
        var staff = await _users.GetByIdAsync(_currentUser.UserId.Value, cancellationToken);

        var outboundOrderCode = $"PXK-{code}";
        if (await _uow.OutboundOrders.CodeExistsAsync(outboundOrderCode, null, cancellationToken))
        {
            outboundOrderCode = $"PXK-{code}-{now:ss}";
        }

        var outboundOrder = new OutboundOrder
        {
            OrderCode = outboundOrderCode,
            OutboundDate = request.Dto.ExpectedDeliveryDate ?? now,
            Status = "Assigned", // Sale tạo đơn xong: chờ Owner phân công và kho soạn hàng
            SalesChannel = string.IsNullOrWhiteSpace(request.Dto.SalesChannel) ? "Retail" : request.Dto.SalesChannel.Trim(),
            IsLiquidation = instruments.Any(i => InventoryLifecycle.NormalizeCondition(i.Condition) == "Unrepairable"),
            WorkflowData = $"[Bàn giao #{code} từ Sale: {staff?.FullName ?? staff?.Username ?? "Sale Staff"}]\n" +
                      $"Khách hàng: {request.Dto.CustomerName.Trim()}" +
                      (string.IsNullOrWhiteSpace(request.Dto.CustomerPhone) ? "" : $" - SĐT: {request.Dto.CustomerPhone.Trim()}") +
                      (string.IsNullOrWhiteSpace(request.Dto.DeliveryAddress) ? "" : $"\nĐịa chỉ nhận: {request.Dto.DeliveryAddress.Trim()}") +
                      (string.IsNullOrWhiteSpace(request.Dto.Notes) ? "" : $"\nGhi chú từ Sale: {request.Dto.Notes.Trim()}"),
            CreatedBy = _currentUser.UserId.Value,
            AssignedTo = null, // Chờ Owner xem xét và phân công nhân viên
            CreatedAt = now,
            UpdatedAt = now
        };

        outboundOrder.WorkflowData = OrderHandoverDeliveryInfo.Apply(outboundOrder.WorkflowData, request.Dto);
        OutboundDeliverySchedule.Write(outboundOrder, request.Dto.ExpectedDeliveryDate);
        OutboundOrderPaymentDetailsMapping.Apply(outboundOrder, request.Dto.PaymentDetails);
        if (accessoryRequests.Count > 0)
        {
            var accessoryData = request.Dto.Items.Where(item => item.AccessoryId.HasValue).Select(item => new
            {
                accessoryId = item.AccessoryId!.Value,
                item.Quantity,
                item.SalePrice,
                notes = item.Notes?.Trim()
            });
            outboundOrder.WorkflowData +=
                $"\n[ACCESSORY_ITEMS:{System.Text.Json.JsonSerializer.Serialize(accessoryData)}:ACCESSORY_ITEMS]";
        }

        var handover = new OrderHandover
        {
            HandoverCode = code,
            SaleStaffId = _currentUser.UserId.Value,
            CustomerName = request.Dto.CustomerName.Trim(),
            CustomerPhone = request.Dto.CustomerPhone?.Trim(),
            DeliveryAddress = request.Dto.DeliveryAddress?.Trim(),
            SalesChannel = outboundOrder.SalesChannel,
            ExpectedDeliveryDate = request.Dto.ExpectedDeliveryDate,
            Status = "WAITING_PICKING",
            Notes = request.Dto.Notes?.Trim(),
            CreatedAt = now,
            UpdatedAt = now
        };

        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            await _uow.OutboundOrders.AddAsync(outboundOrder, ct);
            if (generateCode)
            {
                var sequence = outboundOrder.OutboundOrderId;
                var generatedCode = $"PXK-{sequence:D4}";
                while (await _uow.OutboundOrders.CodeExistsAsync(generatedCode, outboundOrder.OutboundOrderId, ct))
                    generatedCode = $"PXK-{++sequence:D4}";
                outboundOrder.OrderCode = generatedCode;
                outboundOrder.WorkflowData = outboundOrder.WorkflowData?.Replace($"[Bàn giao #{code} từ Sale:",
                    $"[Bàn giao #{generatedCode} từ Sale:", StringComparison.Ordinal);
                handover.HandoverCode = generatedCode;
            }

            foreach (var inst in instruments)
            {
                var itemDto = request.Dto.Items.FirstOrDefault(x => x.InstrumentId == inst.InstrumentId);
                outboundOrder.Items.Add(new OutboundOrderItem
                {
                    InstrumentId = inst.InstrumentId,
                    FromLocationId = inst.LocationId ?? 1,
                    SalePrice = inst.SellingPrice ?? itemDto?.SalePrice,
                    CostPrice = inst.CurrentCostPrice
                });

                inst.Status = "Reserved";
                inst.UpdatedAt = now;
                await _uow.Instruments.UpdateAsync(inst, ct);
            }
            foreach (var requestItem in accessoryRequests)
            {
                var accessory = accessories.Single(item => item.AccessoryId == requestItem.AccessoryId);
                accessory.StockQuantity -= requestItem.Quantity;
                accessory.UpdatedAt = now;
                await _uow.Accessories.UpdateAsync(accessory, ct);
            }

            await _uow.SaveChangesAsync(ct);

            handover.OutboundOrderId = outboundOrder.OutboundOrderId;
            handover.OutboundOrder = outboundOrder;

            foreach (var itemDto in request.Dto.Items)
            {
                var inst = itemDto.InstrumentId.HasValue ? instruments.First(x => x.InstrumentId == itemDto.InstrumentId.Value) : null;
                var accessory = itemDto.AccessoryId.HasValue ? accessories.First(x => x.AccessoryId == itemDto.AccessoryId.Value) : null;
                handover.Items.Add(new OrderHandoverItem
                {
                    InstrumentId = inst?.InstrumentId,
                    AccessoryId = accessory?.AccessoryId,
                    Quantity = itemDto.Quantity,
                    SalePrice = inst?.SellingPrice ?? itemDto.SalePrice ?? accessory?.UnitPrice,
                    Notes = itemDto.Notes?.Trim()
                });
            }

            // OrderHandovers and OrderHandoverItems are no longer physical tables.
            // The Sale request is persisted directly through OutboundOrder and its items.
            await _uow.SaveChangesAsync(ct);
        }, cancellationToken);

        var totalAmount = handover.Items.Sum(i => (i.SalePrice ?? 0) * i.Quantity);

        return Result<OrderHandoverSummaryDto>.Success(new OrderHandoverSummaryDto
        {
            OrderHandoverId = outboundOrder.OutboundOrderId,
            HandoverCode = handover.HandoverCode,
            SaleStaffId = handover.SaleStaffId,
            SaleStaffName = staff?.FullName ?? staff?.Username ?? "Sale Staff",
            CustomerName = handover.CustomerName,
            CustomerPhone = handover.CustomerPhone,
            DeliveryAddress = handover.DeliveryAddress,
            DeliveryInfo = OrderHandoverDeliveryInfo.Read(outboundOrder.WorkflowData),
            PaymentDetails = OutboundOrderPaymentDetailsMapping.Read(outboundOrder),
            SalesChannel = handover.SalesChannel,
            ExpectedDeliveryDate = handover.ExpectedDeliveryDate,
            Status = handover.Status,
            Notes = handover.Notes,
            OutboundOrderId = outboundOrder.OutboundOrderId,
            OutboundOrderCode = outboundOrder.OrderCode,
            ItemCount = handover.Items.Count,
            TotalAmount = totalAmount,
            CreatedAt = handover.CreatedAt,
            UpdatedAt = handover.UpdatedAt
        }, 201);
    }
}

public sealed class FinalizeOrderHandoverCommandHandler : IRequestHandler<FinalizeOrderHandoverCommand, Result<bool>>
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;
    private readonly IMediator _mediator;

    public FinalizeOrderHandoverCommandHandler(IUnitOfWork uow, ICurrentUserService currentUser, IMediator mediator)
    { _uow = uow; _currentUser = currentUser; _mediator = mediator; }

    public async Task<Result<bool>> Handle(FinalizeOrderHandoverCommand request, CancellationToken cancellationToken)
    {
        if (!_currentUser.UserId.HasValue) return Result<bool>.Failure("Chưa đăng nhập", 401);
        var handover = await _uow.OrderHandovers.GetByIdAsync(request.Id, cancellationToken);
        if (handover == null) return Result<bool>.Failure("Không tìm thấy đơn xuất hàng", 404);
        if (handover.SaleStaffId != _currentUser.UserId.Value)
            return Result<bool>.Failure("Chỉ Sale Staff tạo đơn mới được chốt đơn", 403);
        if (!handover.OutboundOrderId.HasValue) return Result<bool>.Failure("Đơn chưa có phiếu xuất kho", 409);

        var outbound = await _uow.OutboundOrders.GetByIdAsync(handover.OutboundOrderId.Value, cancellationToken);
        if (outbound == null) return Result<bool>.Failure("Không tìm thấy phiếu xuất kho", 404);
        if (outbound.Status == "PendingDispatch" && outbound.DispatchOrder != null)
        {
            // Chốt xuất hàng is idempotent. Starting delivery is a separate
            // action from the pending dispatch screen.
            return Result<bool>.Success(true);
        }
        if (outbound.Status is "Dispatched" or "Completed")
            return Result<bool>.Success(true);
        if (outbound.Status is not ("Assigned" or "Picking" or "Inspected"))
            return Result<bool>.Failure("Phiếu xuất chưa sẵn sàng để chốt", 409);

        static bool IsFinal(string? value) => value?.Trim().ToLowerInvariant()
            is "pass" or "unrepairable" or "missing" or "lost" or "damaged" or "scratched";
        var activeItems = outbound.Items.Where(item => !item.ReplacedByItemId.HasValue
            && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true).ToList();
        var repairOrders = await _uow.RepairOrders.GetByInstrumentIdsAsync(
            activeItems.Select(item => item.InstrumentId).Distinct(), cancellationToken);
        string? EffectiveStatus(OutboundOrderItem item)
        {
            var status = item.Status;
            var repairOrder = item.RepairOrderId.HasValue
                ? repairOrders.FirstOrDefault(order => order.RepairOrderId == item.RepairOrderId.Value
                    && !string.Equals(order.Status, "CANCELLED", StringComparison.OrdinalIgnoreCase))
                : null;
            repairOrder ??= repairOrders.FirstOrDefault(order => order.InstrumentId == item.InstrumentId
                && !string.Equals(order.Status, "CANCELLED", StringComparison.OrdinalIgnoreCase)
                && order.Notes?.Contains(outbound.OrderCode, StringComparison.Ordinal) == true);
            if (repairOrder == null && InventoryLifecycle.NormalizeCondition(item.Instrument?.Condition) == "Used")
                repairOrder = repairOrders.FirstOrDefault(order => order.InstrumentId == item.InstrumentId
                    && !string.Equals(order.Status, "CANCELLED", StringComparison.OrdinalIgnoreCase));

            // The detail query exposes a completed repair/inspection as "pass".
            // Finalization must use the same effective value instead of rejecting
            // the older persisted repair_* status hidden behind that display value.
            if (string.Equals(repairOrder?.Status, "COMPLETED", StringComparison.OrdinalIgnoreCase)
                && (string.IsNullOrWhiteSpace(status)
                    || status.StartsWith("repair_", StringComparison.OrdinalIgnoreCase)
                    || string.Equals(status, "under_inspection", StringComparison.OrdinalIgnoreCase)))
                return "pass";
            return status;
        }
        var effectiveStatuses = activeItems.ToDictionary(
            item => item.OutboundOrderItemId, EffectiveStatus);
        if (activeItems.Count == 0 || activeItems.Any(item => !IsFinal(effectiveStatuses[item.OutboundOrderItemId])))
            return Result<bool>.Failure("Tất cả đàn phải có kết quả kiểm hàng cuối cùng trước khi chốt đơn", 409);
        if (!activeItems.Any(item => string.Equals(effectiveStatuses[item.OutboundOrderItemId], "pass", StringComparison.OrdinalIgnoreCase)))
            return Result<bool>.Failure("Cần ít nhất một cây đàn đạt để xuất hàng", 409);

        var activeAccessories = handover.Items.Where(item => item.AccessoryId.HasValue
            && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true).ToList();
        var accessoryDtos = new List<UpdateOutboundAccessoryItemDto>();
        foreach (var item in activeAccessories)
        {
            var match = System.Text.RegularExpressions.Regex.Match(item.Notes ?? "",
                @"^\[OUTBOUND_PICKING:status=(pass|missing);available=(\d+)\](?:\r?\n)?",
                System.Text.RegularExpressions.RegexOptions.IgnoreCase);
            if (!match.Success || !int.TryParse(match.Groups[2].Value, out var available))
                return Result<bool>.Failure("Tất cả phụ kiện phải có kết quả kiểm hàng trước khi chốt đơn", 409);
            accessoryDtos.Add(new UpdateOutboundAccessoryItemDto
            {
                OrderHandoverItemId = item.OrderHandoverItemId,
                Status = match.Groups[1].Value.ToLowerInvariant(),
                AvailableQuantity = available,
                Notes = (item.Notes ?? "").Substring(match.Length).Trim() is var note && note.Length > 0 ? note : null
            });
        }

        UpdateOutboundOrderDto Payload(string status) => new()
        {
            OrderCode = outbound.OrderCode,
            OutboundDate = outbound.OutboundDate,
            Status = status,
            AssignedTo = outbound.AssignedTo,
            Items = activeItems.Select(item => new UpdateOutboundOrderItemDto
            {
                OutboundOrderItemId = item.OutboundOrderItemId,
                Status = effectiveStatuses[item.OutboundOrderItemId],
                Notes = item.Notes
            }).ToList(),
            AccessoryItems = accessoryDtos
        };

        if (outbound.Status != "Inspected")
        {
            var inspected = await _mediator.Send(new UpdateOutboundOrderCommand(outbound.OutboundOrderId, Payload("Inspected")), cancellationToken);
            if (!inspected.IsSuccess) return Result<bool>.Failure(inspected.Error ?? "Không thể đồng bộ trạng thái đã kiểm hàng", inspected.StatusCode);
        }
        var completed = await _mediator.Send(new UpdateOutboundOrderCommand(outbound.OutboundOrderId, Payload("Completed")), cancellationToken);
        return completed.IsSuccess
            ? Result<bool>.Success(true)
            : Result<bool>.Failure(completed.Error ?? "Không thể chốt đơn xuất hàng", completed.StatusCode);
    }
}

public sealed class UpdateOrderHandoverCommandHandler : IRequestHandler<UpdateOrderHandoverCommand, Result<OrderHandoverSummaryDto>>
{
    internal static async Task ReleaseRemovedPianosAsync(IUnitOfWork uow, OutboundOrder outbound, CancellationToken ct)
    {
        if (outbound.Status == "Cancelled" || outbound.DispatchOrder != null) return;
        var removed = outbound.Items.Where(item => !item.WasIssued
            && item.Status == "restock_pending"
            && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) == true).ToList();
        if (removed.Count == 0) return;
        var otherOrders = await uow.OutboundOrders.GetAllAsync(ct);
        foreach (var item in removed)
        {
            var instrument = item.Instrument ?? await uow.Instruments.GetByIdAsync(item.InstrumentId);
            var reservedElsewhere = otherOrders.Any(order => order.OutboundOrderId != outbound.OutboundOrderId
                && order.Status is not ("Cancelled" or "Deleted" or "Failed" or "Completed" or "Dispatched")
                && order.Items.Any(row => row.InstrumentId == item.InstrumentId && !row.ReplacedByItemId.HasValue
                    && row.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true));
            if (instrument != null && !reservedElsewhere
                && instrument.Status is not ("Sold" or "Lost" or "Scrapped" or "Dispatching"))
            {
                var repair = item.RepairOrderId.HasValue
                    ? await uow.RepairOrders.GetByIdAsync(item.RepairOrderId.Value, ct) : null;
                var activeRepair = repair != null && repair.Status is not ("COMPLETED" or "CANCELLED" or "UNREPAIRABLE" or "REJECTED");
                var condition = InventoryLifecycle.NormalizeCondition(instrument.Condition);
                instrument.Status = condition == "Unrepairable" ? "PendingDisposal"
                    : activeRepair || condition == "Used" ? "Out-for-repair" : "Available";
                instrument.UpdatedAt = DateTime.UtcNow;
                await uow.Instruments.UpdateAsync(instrument, ct);
            }
            item.Status = "restocked";
            item.Notes = (item.Notes ?? "").Replace("[RESTOCK_PENDING]", "", StringComparison.Ordinal)
                + "\n[RELEASED_FROM_HANDOVER]\nĐã bỏ đàn khỏi đơn và giải phóng giữ hàng tại vị trí hiện tại.";
        }
    }

    internal static bool SplitUncheckedAccessoryIncrease(OrderHandover handover)
    {
        var changed = false;
        foreach (var item in handover.Items.Where(i => i.AccessoryId.HasValue
            && i.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true).ToList())
        {
            var match = System.Text.RegularExpressions.Regex.Match(item.Notes ?? "", @"^\[OUTBOUND_PICKING:status=pass;available=(\d+)\]", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
            if (!match.Success || !int.TryParse(match.Groups[1].Value, out var picked) || picked >= item.Quantity) continue;
            var additional = item.Quantity - picked;
            if (picked > 0)
            {
                item.Quantity = picked;
                item.Notes = System.Text.RegularExpressions.Regex.Replace(item.Notes!,
                    @"(?:\r?\n)?Đã soạn \d+/\d+\. Phần bổ sung chưa được kiểm hàng\.", "");
                handover.Items.Add(new OrderHandoverItem { AccessoryId = item.AccessoryId, Quantity = additional, SalePrice = item.SalePrice });
            }
            else item.Notes = null;
            changed = true;
        }
        return changed;
    }
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    private readonly IRepairPartRepository? _repairParts;

    public UpdateOrderHandoverCommandHandler(IUnitOfWork uow, ICurrentUserService currentUser, IRepairPartRepository? repairParts = null)
    {
        _repairParts = repairParts;
        _uow = uow;
        _currentUser = currentUser;
    }

    public async Task<Result<OrderHandoverSummaryDto>> Handle(UpdateOrderHandoverCommand request, CancellationToken cancellationToken)
    {
        if (!_currentUser.UserId.HasValue) return Result<OrderHandoverSummaryDto>.Failure("Chưa đăng nhập", 401);
        var handover = await _uow.OrderHandovers.GetByIdAsync(request.Id, cancellationToken);
        if (handover == null) return Result<OrderHandoverSummaryDto>.Failure("Không tìm thấy đơn bàn giao", 404);
        if (handover.SaleStaffId != _currentUser.UserId.Value) return Result<OrderHandoverSummaryDto>.Failure("Chỉ Sale Staff tạo đơn mới được cập nhật", 403);
        var outbound = handover.OutboundOrderId.HasValue
            ? await _uow.OutboundOrders.GetByIdAsync(handover.OutboundOrderId.Value, cancellationToken) : null;
        if (handover.Status is not ("PENDING" or "WAITING_PICKING") || outbound == null
            || outbound.Status is not ("PendingReview" or "Assigned" or "Picking" or "Inspected"))
            return Result<OrderHandoverSummaryDto>.Failure("Chỉ cập nhật được đơn chưa chốt xuất hàng", 409);
        if (request.Dto.Items == null || request.Dto.Items.Count == 0)
            return Result<OrderHandoverSummaryDto>.Failure("Đơn bàn giao phải có ít nhất 1 sản phẩm", 400);
        if (request.Dto.Items.Any(item => item.InstrumentId.HasValue == item.AccessoryId.HasValue || item.Quantity < 1))
            return Result<OrderHandoverSummaryDto>.Failure("Dòng sản phẩm không hợp lệ", 400);

        var requestedInstrumentIds = request.Dto.Items.Where(item => item.InstrumentId.HasValue)
            .Select(item => item.InstrumentId!.Value).Distinct().ToList();
        var existingInstrumentIds = outbound.Items.Where(item => !item.ReplacedByItemId.HasValue)
            .Select(item => item.InstrumentId).ToHashSet();
        var handoverInstrumentIds = handover.Items.Where(item => item.InstrumentId.HasValue)
            .Select(item => item.InstrumentId!.Value).ToHashSet();
        var instruments = new List<Instrument>();
        foreach (var id in requestedInstrumentIds)
        {
            var instrument = await _uow.Instruments.GetByIdAsync(id);
            if (instrument == null) return Result<OrderHandoverSummaryDto>.Failure($"Không tìm thấy nhạc cụ ID {id}", 404);
            // An instrument already reserved by this handover remains valid even
            // when an older/incomplete outbound order no longer contains its row.
            // The update transaction below will add the missing outbound row back.
            if (!existingInstrumentIds.Contains(id) && !handoverInstrumentIds.Contains(id)
                && !InventoryLifecycle.CanIssue(instrument))
                return Result<OrderHandoverSummaryDto>.Failure($"Nhạc cụ {instrument.SerialNumber ?? instrument.InventoryNumber} không còn sẵn sàng", 409);
            instruments.Add(instrument);
        }
        var accessoryRequests = request.Dto.Items.Where(item => item.AccessoryId.HasValue)
            .GroupBy(item => item.AccessoryId!.Value).ToDictionary(group => group.Key, group => group.Sum(item => item.Quantity));
        var accessoryEntities = new Dictionary<long, Accessory>();
        foreach (var entry in accessoryRequests)
        {
            var accessory = await _uow.Accessories.GetByIdAsync(entry.Key, cancellationToken);
            if (accessory == null) return Result<OrderHandoverSummaryDto>.Failure($"Không tìm thấy phụ kiện ID {entry.Key}", 404);
            var oldQuantity = handover.Items.Where(item => item.AccessoryId == entry.Key
                && item.Notes?.Contains("[RESTOCKED]", StringComparison.Ordinal) != true).Sum(item => item.Quantity);
            if (accessory.StockQuantity + oldQuantity < entry.Value)
                return Result<OrderHandoverSummaryDto>.Failure($"Phụ kiện '{accessory.AccessoryName}' không đủ tồn kho", 409);
            accessoryEntities[entry.Key] = accessory;
        }

        var now = DateTime.UtcNow;
        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            await ReleaseRemovedPianosAsync(_uow, outbound, ct);
            var preparationTasks = await _uow.RepairOrders.GetByInstrumentIdsAsync(
                outbound.Items.Select(item => item.InstrumentId).Distinct().ToList(), ct);
            foreach (var item in outbound.Items.Where(item => !item.ReplacedByItemId.HasValue
                && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true))
            {
                var preparation = Queries.GetOutboundOrderByIdQueryHandler.FindLinkedRepairOrder(
                    outbound, item, preparationTasks, handover.HandoverCode);
                if (preparation == null) continue;
                item.RepairOrderId = preparation.RepairOrderId;
                if (preparation.Status == "COMPLETED" && item.Status?.StartsWith("repair_", StringComparison.OrdinalIgnoreCase) == true)
                    item.Status = null;
            }
            // Reconcile legacy rows that were incorrectly sent through the
            // restock flow even though the persisted picking report says lost.
            foreach (var legacyItem in outbound.Items.Where(item =>
                item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) == true
                && item.Notes.Contains("[REMOVED_MISSING_RECORDED]", StringComparison.Ordinal) != true))
            {
                var legacyInstrument = legacyItem.Instrument ?? await _uow.Instruments.GetByIdAsync(legacyItem.InstrumentId);
                var legacyCode = legacyInstrument?.SerialNumber ?? legacyInstrument?.InventoryNumber;
                var reportSaysMissing = !string.IsNullOrWhiteSpace(legacyCode)
                    && (outbound.WorkflowData?.Contains($"[{legacyCode}: Còn thiếu", StringComparison.OrdinalIgnoreCase) == true
                        || outbound.WorkflowData?.Contains($"[{legacyCode}: Bị mất", StringComparison.OrdinalIgnoreCase) == true);
                if (!reportSaysMissing || legacyInstrument is null) continue;
                var previousLocationId = legacyInstrument.LocationId ?? legacyItem.FromLocationId;
                legacyItem.Status = "missing";
                legacyItem.Notes = $"{legacyItem.Notes}\n[REMOVED_MISSING_RECORDED]";
                legacyInstrument.Status = "Lost";
                legacyInstrument.LocationId = null;
                legacyInstrument.UpdatedAt = now;
                await _uow.InventoryTransactions.AddAsync(new InventoryTransaction
                {
                    InstrumentId = legacyInstrument.InstrumentId,
                    TransactionType = "Adjustment",
                    FromLocationId = previousLocationId,
                    ToLocationId = null,
                    ReferenceType = "OutboundMissingReport",
                    ReferenceId = outbound.OutboundOrderId,
                    PerformedBy = outbound.AssignedTo ?? _currentUser.UserId.Value,
                    TransactionDate = now,
                    Notes = $"Hiệu chỉnh lịch sử: Warehouse Staff đã báo mất/thiếu khi soạn phiếu {outbound.OrderCode}."
                }, ct);
                await _uow.Instruments.UpdateAsync(legacyInstrument, ct);
            }
            var splitUncheckedAccessories = SplitUncheckedAccessoryIncrease(handover);
            var removedPassedAccessories = handover.Items
                .Where(item => item.AccessoryId.HasValue
                    && item.Notes?.Contains("[RESTOCKED]", StringComparison.Ordinal) != true
                    && (item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) == true
                        || !accessoryRequests.ContainsKey(item.AccessoryId.Value))
                    && (string.Equals(outbound.Status, "Inspected", StringComparison.OrdinalIgnoreCase)
                        || item.Notes?.Contains("[OUTBOUND_PICKING:status=pass;", StringComparison.OrdinalIgnoreCase) == true
                        || (!string.IsNullOrWhiteSpace(item.Accessory?.AccessoryCode)
                            && outbound.WorkflowData?.Contains(item.Accessory.AccessoryCode, StringComparison.OrdinalIgnoreCase) == true
                            && outbound.WorkflowData.Contains("Khớp hàng (Đạt)", StringComparison.OrdinalIgnoreCase))))
                .ToList();
            var currentActiveItems = outbound.Items.Where(item => !item.ReplacedByItemId.HasValue
                && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true).ToList();
            var removedItems = currentActiveItems.Where(item => !requestedInstrumentIds.Contains(item.InstrumentId)).ToList();
            foreach (var item in removedItems)
            {
                if (item.RepairOrderId.HasValue)
                {
                    var repairOrder = await _uow.RepairOrders.GetByIdAsync(item.RepairOrderId.Value, ct);
                    if (repairOrder != null)
                    {
                        await RepairCancellation.ApplyAsync(repairOrder,
                            $"Sale bỏ sản phẩm khỏi đơn bàn giao {handover.HandoverCode}.", _repairParts, ct);
                        await _uow.RepairOrders.UpdateAsync(repairOrder, ct);
                    }
                }
                var instrument = item.Instrument ?? await _uow.Instruments.GetByIdAsync(item.InstrumentId);
                var itemCode = instrument?.SerialNumber ?? instrument?.InventoryNumber;
                var reportedMissing = InventoryLifecycle.IsLostReport(item.Status)
                    || (!string.IsNullOrWhiteSpace(itemCode)
                        && (outbound.WorkflowData?.Contains($"[{itemCode}: Còn thiếu", StringComparison.OrdinalIgnoreCase) == true
                            || outbound.WorkflowData?.Contains($"[{itemCode}: Bị mất", StringComparison.OrdinalIgnoreCase) == true));
                var wasPickedSuccessfully = string.Equals(item.Status, "pass", StringComparison.OrdinalIgnoreCase);
                if (reportedMissing)
                {
                    var alreadyRecorded = item.Notes?.Contains("[REMOVED_MISSING_RECORDED]", StringComparison.Ordinal) == true;
                    item.Status = "missing";
                    item.Notes = string.IsNullOrWhiteSpace(item.Notes)
                        ? "[REMOVED_FROM_HANDOVER]\n[REMOVED_MISSING_RECORDED]\nSản phẩm mất/thiếu đã được loại khỏi danh sách xuất hiện hành."
                        : $"{item.Notes}\n[REMOVED_FROM_HANDOVER]\n[REMOVED_MISSING_RECORDED]\nSản phẩm mất/thiếu đã được loại khỏi danh sách xuất hiện hành.";
                    if (instrument != null)
                    {
                        var previousLocationId = instrument.LocationId ?? item.FromLocationId;
                        instrument.Status = "Lost";
                        instrument.LocationId = null;
                        instrument.UpdatedAt = now;
                        if (!alreadyRecorded)
                            await _uow.InventoryTransactions.AddAsync(new InventoryTransaction
                            {
                                InstrumentId = instrument.InstrumentId,
                                TransactionType = "Adjustment",
                                FromLocationId = previousLocationId,
                                ToLocationId = null,
                                ReferenceType = "OutboundMissingReport",
                                ReferenceId = outbound.OutboundOrderId,
                                PerformedBy = outbound.AssignedTo ?? _currentUser.UserId.Value,
                                TransactionDate = now,
                                Notes = $"Warehouse Staff báo mất/thiếu khi soạn phiếu {outbound.OrderCode}."
                            }, ct);
                        await _uow.Instruments.UpdateAsync(instrument, ct);
                    }
                    continue;
                }
                if (wasPickedSuccessfully)
                {
                    item.Status = "restock_pending";
                    item.Notes = string.IsNullOrWhiteSpace(item.Notes)
                        ? "[REMOVED_FROM_HANDOVER]"
                        : $"{item.Notes}\n[REMOVED_FROM_HANDOVER]";
                    continue;
                }

                // Retain both new and used pianos for Sale/Owner removal history.
                item.Status = null;
                item.Notes = $"{item.Notes}\n[REMOVED_FROM_HANDOVER]\n[RELEASED_FROM_HANDOVER]";
                if (instrument != null)
                {
                    var condition = InventoryLifecycle.NormalizeCondition(instrument.Condition);
                    instrument.Status = item.RepairOrderId.HasValue || condition == "Used" ? "Out-for-repair"
                        : condition == "Unrepairable" ? "PendingDisposal" : "Available";
                    instrument.UpdatedAt = now;
                    await _uow.Instruments.UpdateAsync(instrument, ct);
                }
            }

            await ReleaseRemovedPianosAsync(_uow, outbound, ct);
            var hasAddedInstruments = instruments.Any(inst => currentActiveItems.All(item => item.InstrumentId != inst.InstrumentId));
            // Keep picked quantities and their report IDs; only the extra quantity
            // becomes a new, unchecked line awaiting Owner's assignment.
            var activeAccessoryGroups = handover.Items.Where(item => item.AccessoryId.HasValue
                && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true
                && item.Notes?.Contains("[RESTOCKED]", StringComparison.Ordinal) != true)
                .GroupBy(item => item.AccessoryId!.Value).ToDictionary(group => group.Key, group => group.ToList());
            var preservedAccessories = new HashSet<OrderHandoverItem>();
            foreach (var entry in accessoryRequests)
            {
                var remaining = entry.Value;
                var activeRows = activeAccessoryGroups.GetValueOrDefault(entry.Key) ?? [];
                // Keep already prepared quantities first when Sale reduces a line.
                // A prepared surplus stays reserved until warehouse confirms restock.
                foreach (var row in activeRows.OrderByDescending(row => row.Notes?.StartsWith(
                    "[OUTBOUND_PICKING:status=pass;", StringComparison.OrdinalIgnoreCase) == true))
                {
                    var prepared = row.Notes?.StartsWith("[OUTBOUND_PICKING:status=pass;", StringComparison.OrdinalIgnoreCase) == true;
                    if (remaining <= 0)
                    {
                        if (prepared) removedPassedAccessories.Add(row);
                        continue;
                    }
                    if (remaining < row.Quantity && prepared)
                    {
                        var surplus = row.Quantity - remaining;
                        var removed = new OrderHandoverItem { AccessoryId = row.AccessoryId, Quantity = surplus,
                            SalePrice = row.SalePrice, Notes = $"[OUTBOUND_PICKING:status=pass;available={surplus}]" };
                        handover.Items.Add(removed);
                        removedPassedAccessories.Add(removed);
                        row.Quantity = remaining;
                        row.Notes = System.Text.RegularExpressions.Regex.Replace(row.Notes!,
                            @"^\[OUTBOUND_PICKING:status=pass;available=\d+\]",
                            $"[OUTBOUND_PICKING:status=pass;available={remaining}]", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
                    }
                    // Unchecked/missing decreases retain the existing release and
                    // reservation path below rather than inventing a passed result.
                    if (remaining < row.Quantity) continue;
                    preservedAccessories.Add(row);
                    remaining -= row.Quantity;
                }
                foreach (var row in removedPassedAccessories.Where(row => row.AccessoryId == entry.Key
                    && row.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) == true).ToList())
                {
                    if (remaining <= 0) break;
                    if (remaining < row.Quantity)
                    {
                        var surplus = row.Quantity - remaining;
                        var removed = new OrderHandoverItem { AccessoryId = row.AccessoryId, Quantity = surplus,
                            SalePrice = row.SalePrice, Notes = row.Notes };
                        handover.Items.Add(removed);
                        removedPassedAccessories.Add(removed);
                        row.Quantity = remaining;
                    }
                    row.Notes = string.Join("\n", (row.Notes ?? "").Split('\n')
                        .Where(line => line.Trim() is not ("[REMOVED_FROM_HANDOVER]" or "[RESTOCK_PENDING]")
                            && !line.StartsWith("Sale Staff đã xóa phụ kiện", StringComparison.Ordinal)));
                    row.Notes = System.Text.RegularExpressions.Regex.Replace(row.Notes,
                        @"^\[OUTBOUND_PICKING:status=pass;available=\d+\]",
                        $"[OUTBOUND_PICKING:status=pass;available={row.Quantity}]", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
                    removedPassedAccessories.Remove(row);
                    preservedAccessories.Add(row);
                    remaining -= row.Quantity;
                }
            }
            var preservedQuantities = preservedAccessories.GroupBy(item => item.AccessoryId!.Value)
                .ToDictionary(group => group.Key, group => group.Sum(item => item.Quantity));
            var hasAddedAccessories = splitUncheckedAccessories || accessoryRequests.Any(entry => entry.Value
                > (activeAccessoryGroups.TryGetValue(entry.Key, out var rows) ? rows.Sum(item => item.Quantity) : 0));
            foreach (var instrument in instruments.Where(inst => currentActiveItems.All(item => item.InstrumentId != inst.InstrumentId)))
            {
                long? repairOrderId = null;
                var historicalItem = outbound.Items.FirstOrDefault(item =>
                    item.InstrumentId == instrument.InstrumentId
                    && !item.ReplacedByItemId.HasValue
                    && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) == true);
                if (historicalItem?.RepairOrderId is long historicalRepairOrderId)
                {
                    var historicalRepair = await _uow.RepairOrders.GetByIdAsync(historicalRepairOrderId, ct);
                    if (historicalRepair != null && historicalRepair.Status != "CANCELLED")
                        repairOrderId = historicalRepairOrderId;
                }
                if (historicalItem != null)
                {
                    // The unique index allows only one row per instrument/order.
                    // Re-activate the historical row instead of inserting a
                    // duplicate when Sale adds a previously removed piano again.
                    historicalItem.Status = historicalItem.Status is "restock_pending" or "restocked" ? "pass" : null;
                    historicalItem.RepairOrderId = repairOrderId;
                    historicalItem.Notes = string.Join("\n", (historicalItem.Notes ?? "")
                        .Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                        .Where(line => line != "[REMOVED_FROM_HANDOVER]"
                            && line != "[RESTOCK_PENDING]"
                            && line != "[RESTOCKED]"
                            && line != "[RELEASED_FROM_HANDOVER]"
                            && !line.StartsWith("Đã bỏ đàn khỏi đơn và giải phóng giữ hàng", StringComparison.Ordinal)
                            && !line.StartsWith("Sale Staff đã xóa sản phẩm", StringComparison.Ordinal)
                            && !line.StartsWith("Sản phẩm đã được soạn đạt và bị xóa", StringComparison.Ordinal)
                            && !line.StartsWith("Warehouse Staff đã xác nhận xếp lại đàn", StringComparison.Ordinal)));
                    if (string.IsNullOrWhiteSpace(historicalItem.Notes)) historicalItem.Notes = null;
                    instrument.Status = "Reserved";
                    instrument.UpdatedAt = now;
                    await _uow.Instruments.UpdateAsync(instrument, ct);
                    continue;
                }
                outbound.Items.Add(new OutboundOrderItem
                {
                    InstrumentId = instrument.InstrumentId, FromLocationId = instrument.LocationId ?? 1,
                    CostPrice = instrument.CurrentCostPrice, RepairOrderId = repairOrderId
                });
                instrument.Status = "Reserved";
                instrument.UpdatedAt = now;
                await _uow.Instruments.UpdateAsync(instrument, ct);
            }

            foreach (var oldAccessory in handover.Items.Where(item => item.AccessoryId.HasValue))
            {
                if (preservedAccessories.Contains(oldAccessory)) continue;
                if (removedPassedAccessories.Any(item => item.AccessoryId == oldAccessory.AccessoryId)) continue;
                // A historical item already confirmed as RESTOCKED has already
                // been returned to Accessory.StockQuantity. Do not credit it a
                // second time when Sale adds the same accessory back to the order.
                if (oldAccessory.Notes?.Contains("[RESTOCKED]", StringComparison.Ordinal) == true) continue;
                var accessory = await _uow.Accessories.GetByIdAsync(oldAccessory.AccessoryId!.Value, ct);
                if (accessory != null)
                {
                    var missingMatch = System.Text.RegularExpressions.Regex.Match(
                        oldAccessory.Notes ?? "", @"^\[OUTBOUND_PICKING:status=missing;available=(\d+)\]",
                        System.Text.RegularExpressions.RegexOptions.IgnoreCase);
                    if (missingMatch.Success)
                    {
                        // The reported available quantity belongs only to this
                        // outbound line. It must not overwrite shared inventory,
                        // and a missing quantity must not be credited back either.
                        continue;
                    }
                    accessory.StockQuantity += oldAccessory.Quantity;
                    await _uow.Accessories.UpdateAsync(accessory, ct);
                }
            }
            foreach (var existingItem in handover.Items
                .Where(item => !removedPassedAccessories.Contains(item) && !preservedAccessories.Contains(item)).ToList())
                handover.Items.Remove(existingItem);
            foreach (var preserved in preservedAccessories)
                preserved.SalePrice = request.Dto.Items.First(item => item.AccessoryId == preserved.AccessoryId).SalePrice;
            foreach (var itemDto in request.Dto.Items.Where(item => item.InstrumentId.HasValue))
                handover.Items.Add(new OrderHandoverItem
                {
                    InstrumentId = itemDto.InstrumentId, AccessoryId = itemDto.AccessoryId,
                    Quantity = itemDto.Quantity, SalePrice = itemDto.SalePrice, Notes = itemDto.Notes?.Trim()
                });
            foreach (var entry in accessoryRequests)
            {
                var additionalQuantity = entry.Value - preservedQuantities.GetValueOrDefault(entry.Key);
                if (additionalQuantity <= 0) continue;
                handover.Items.Add(new OrderHandoverItem {
                    AccessoryId = entry.Key, Quantity = additionalQuantity,
                    SalePrice = request.Dto.Items.First(item => item.AccessoryId == entry.Key).SalePrice,
                    Notes = null
                });
            }
            foreach (var removedAccessory in removedPassedAccessories)
                if (removedAccessory.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true)
                    removedAccessory.Notes = $"{removedAccessory.Notes}\n[REMOVED_FROM_HANDOVER]\n[RESTOCK_PENDING]\nSale Staff đã xóa phụ kiện sau khi kho soạn đạt; chờ xác nhận hoàn lại kho.";
            foreach (var entry in accessoryRequests)
            {
                var accessory = accessoryEntities[entry.Key];
                accessory.StockQuantity -= entry.Value - preservedQuantities.GetValueOrDefault(entry.Key); accessory.UpdatedAt = now;
                await _uow.Accessories.UpdateAsync(accessory, ct);
            }

            handover.CustomerName = request.Dto.CustomerName.Trim();
            handover.CustomerPhone = request.Dto.CustomerPhone?.Trim();
            handover.DeliveryAddress = request.Dto.DeliveryAddress?.Trim();
            handover.SalesChannel = string.IsNullOrWhiteSpace(request.Dto.SalesChannel) ? "Retail" : request.Dto.SalesChannel.Trim();
            handover.ExpectedDeliveryDate = request.Dto.ExpectedDeliveryDate;
            handover.Notes = request.Dto.Notes?.Trim();
            handover.UpdatedAt = now;
            outbound.WorkflowData = OrderHandoverDeliveryInfo.Apply(outbound.WorkflowData, request.Dto);
            OutboundOrderPaymentDetailsMapping.Apply(outbound, request.Dto.PaymentDetails);
            OutboundDeliverySchedule.Write(outbound, request.Dto.ExpectedDeliveryDate);
            if (hasAddedInstruments || hasAddedAccessories)
            {
                outbound.Status = "PendingReview";
                handover.Status = "PENDING";
            }
            else if (outbound.Status == "Inspected") outbound.Status = "Picking";
            outbound.UpdatedAt = now;
            await _uow.OutboundOrders.UpdateAsync(outbound, ct);
            await _uow.OrderHandovers.UpdateAsync(handover, ct);
            await _uow.SaveChangesAsync(ct);
        }, cancellationToken);

        return Result<OrderHandoverSummaryDto>.Success(new OrderHandoverSummaryDto
        {
            OrderHandoverId = handover.OrderHandoverId, HandoverCode = handover.HandoverCode,
            SaleStaffId = handover.SaleStaffId, CustomerName = handover.CustomerName,
            CustomerPhone = handover.CustomerPhone, DeliveryAddress = handover.DeliveryAddress,
            DeliveryInfo = OrderHandoverDeliveryInfo.Read(outbound.WorkflowData),
            PaymentDetails = OutboundOrderPaymentDetailsMapping.Read(outbound),
            SalesChannel = handover.SalesChannel, ExpectedDeliveryDate = handover.ExpectedDeliveryDate,
            Status = handover.Status, Notes = handover.Notes, OutboundOrderId = handover.OutboundOrderId,
            OutboundOrderCode = outbound.OrderCode, ItemCount = handover.Items.Sum(item => item.Quantity),
            InstrumentCount = handover.Items.Count(item => item.InstrumentId.HasValue),
            AccessoryCount = handover.Items.Where(item => item.AccessoryId.HasValue).Sum(item => item.Quantity),
            UpdatedAt = handover.UpdatedAt, CreatedAt = handover.CreatedAt
        });
    }
}

public sealed class CancelOrderHandoverCommandHandler : IRequestHandler<CancelOrderHandoverCommand, Result<bool>>
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;
    private readonly IUserRepository? _users;
    private readonly IRepairDetailRepository? _repairDetails;

    private readonly IRepairPartRepository? _repairParts;

    public CancelOrderHandoverCommandHandler(IUnitOfWork uow, ICurrentUserService currentUser, IUserRepository? users = null,
        IRepairDetailRepository? repairDetails = null, IRepairPartRepository? repairParts = null)
    {
        _repairParts = repairParts;
        _uow = uow;
        _currentUser = currentUser;
        _users = users;
        _repairDetails = repairDetails;
    }

    public async Task<Result<bool>> Handle(CancelOrderHandoverCommand request, CancellationToken cancellationToken)
    {
        var handover = await _uow.OrderHandovers.GetByIdAsync(request.Id, cancellationToken);
        if (handover == null)
            return Result<bool>.Failure("Không tìm thấy đơn bàn giao", 404);

        if (handover.Status == "CANCELLED") return Result<bool>.Success(true);
        if (string.IsNullOrWhiteSpace(request.Reason))
            return Result<bool>.Failure("Vui lòng nhập lý do hủy đơn xuất hàng", 400);

        var outbound = handover.OutboundOrderId.HasValue
            ? await _uow.OutboundOrders.GetByIdAsync(handover.OutboundOrderId.Value, cancellationToken)
            : null;
        if (handover.Status is not ("PENDING" or "WAITING_PICKING" or "OUTBOUND_CREATED")
            || (outbound != null && (outbound.Status is not ("PendingReview" or "Draft" or "Assigned" or "Picking" or "Inspected")
                || outbound.DispatchOrder != null || outbound.Items.Any(item => item.WasIssued))))
            return Result<bool>.Failure("Không thể hủy đơn đã xuất hàng hoặc đã kết thúc", 409);

        var now = DateTime.UtcNow;
        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            foreach (var accessoryItem in handover.Items.Where(item => item.AccessoryId.HasValue))
            {
                var accessory = await _uow.Accessories.GetByIdAsync(accessoryItem.AccessoryId!.Value, ct);
                if (accessory != null)
                {
                    accessory.StockQuantity = checked(accessory.StockQuantity + accessoryItem.Quantity);
                    accessory.UpdatedAt = now;
                    await _uow.Accessories.UpdateAsync(accessory, ct);
                }
            }
            handover.Status = "CANCELLED";
            if (_currentUser.UserId.HasValue)
            {
                handover.Notes = string.IsNullOrWhiteSpace(handover.Notes)
                    ? $"[CANCELLED_BY_USER_ID:{_currentUser.UserId.Value}]"
                    : $"{handover.Notes}\n[CANCELLED_BY_USER_ID:{_currentUser.UserId.Value}]";
            }
            if (!string.IsNullOrWhiteSpace(request.Reason))
            {
                handover.Notes = string.IsNullOrWhiteSpace(handover.Notes)
                    ? $"Lý do hủy: {request.Reason.Trim()}"
                    : $"{handover.Notes}\nLý do hủy: {request.Reason.Trim()}";
            }

            if (outbound != null)
            {
                outbound.Status = "Cancelled";
                outbound.UpdatedAt = now;
                foreach (var item in outbound.Items)
                {
                    var instrument = item.Instrument ?? await _uow.Instruments.GetByIdAsync(item.InstrumentId);
                    // A passed item has physically reached the warehouse picking flow
                    // and must be put back after cancellation.  A RepairOrderId does
                    // not change that once the technician's work/inspection has
                    // completed and Warehouse Staff marked the instrument as passed.
                    var passedWarehouseInspection = string.Equals(
                        item.Status, "pass", StringComparison.OrdinalIgnoreCase);
                    if (instrument != null && passedWarehouseInspection)
                    {
                        item.Status = "restock_pending";
                        instrument.Status = "AwaitingRestock";
                        instrument.UpdatedAt = now;
                        await _uow.Instruments.UpdateAsync(instrument, ct);
                    }
                    else if (instrument != null && string.Equals(instrument.Status, "Reserved", StringComparison.OrdinalIgnoreCase))
                    {
                        var condNorm = InventoryLifecycle.NormalizeCondition(instrument.Condition);
                        instrument.Status = condNorm == "Unrepairable" ? "PendingDisposal" : (condNorm == "Used" ? "Out-for-repair" : "Available");
                        instrument.UpdatedAt = now;
                        await _uow.Instruments.UpdateAsync(instrument, ct);
                    }
                    if (item.RepairOrderId.HasValue)
                    {
                        var repairOrder = await _uow.RepairOrders.GetByIdAsync(item.RepairOrderId.Value, ct);
                        if (repairOrder != null)
                        {
                            await RepairCancellation.ApplyAsync(repairOrder,
                                $"Đơn bàn giao {handover.HandoverCode} đã hủy.", _repairParts, ct);
                            await _uow.RepairOrders.UpdateAsync(repairOrder, ct);
                            if (instrument != null && repairOrder.Status is not ("COMPLETED" or "CANCELLED" or "UNREPAIRABLE"))
                            {
                                instrument.Status = "Out-for-repair";
                                instrument.UpdatedAt = now;
                                await _uow.Instruments.UpdateAsync(instrument, ct);
                            }
                        }
                    }
                }
                await _uow.OutboundOrders.UpdateAsync(outbound, ct);
            }

            handover.UpdatedAt = now;
            await _uow.OrderHandovers.UpdateAsync(handover, ct);
            await _uow.SaveChangesAsync(ct);
        }, cancellationToken);

        return Result<bool>.Success(true);
    }
}

public sealed class CreateOrderHandoverCommandValidator : AbstractValidator<CreateOrderHandoverCommand>
{
    public CreateOrderHandoverCommandValidator()
    {
        RuleFor(x => x.Dto).SetValidator(new OrderHandoverInputValidator());
    }
}

public sealed class UpdateOrderHandoverCommandValidator : AbstractValidator<UpdateOrderHandoverCommand>
{
    public UpdateOrderHandoverCommandValidator() => RuleFor(x => x.Dto).SetValidator(new OrderHandoverInputValidator());
}

public sealed class OrderHandoverInputValidator : AbstractValidator<CreateOrderHandoverDto>
{
    public OrderHandoverInputValidator()
    {
        RuleFor(x => x.CustomerName).NotEmpty().WithMessage("Tên khách hàng không được để trống");
        RuleFor(x => x.DeliveryAddress).NotEmpty().WithMessage("Địa chỉ giao hàng không được để trống");
        RuleFor(x => x.Items).NotEmpty().WithMessage("Cần chọn ít nhất 1 sản phẩm");
        RuleFor(x => x.PaymentDetails).NotNull().WithMessage("Vui lòng nhập thông tin thanh toán và thuế suất.");
        RuleFor(x => x.PaymentDetails!).SetValidator(new OutboundOrderPaymentDetailsValidator())
            .When(x => x.PaymentDetails != null);
        When(x => x.DeliveryInfo != null, () =>
        {
            RuleFor(x => x.DeliveryInfo!).SetValidator(new DeliveryCoordinatesValidator());
            RuleFor(x => x.DeliveryInfo!.RecipientEmail).MaximumLength(254).EmailAddress()
                .When(x => !string.IsNullOrWhiteSpace(x.DeliveryInfo?.RecipientEmail)).WithMessage("Email khách hàng không hợp lệ");
            RuleFor(x => x.DeliveryInfo!.TaxOrCccd).MaximumLength(100);
            RuleFor(x => x.DeliveryInfo!.CompanyName).MaximumLength(255);
            RuleFor(x => x.DeliveryInfo!.CarrierName).MaximumLength(255);
            RuleFor(x => x.DeliveryInfo!.DeliveryNotes).MaximumLength(2000);
        });
    }
}

