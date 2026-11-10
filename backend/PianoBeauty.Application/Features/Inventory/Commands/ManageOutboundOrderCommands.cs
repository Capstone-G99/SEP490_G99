using PianoBeauty.Domain.Entities;
using FluentValidation;
using PianoBeauty.Domain;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Inventory.Queries;

namespace PianoBeauty.Application.Features.Inventory.Commands;

public record UpdateOutboundOrderCommand(long Id, UpdateOutboundOrderDto Dto) : IRequest<Result<OutboundOrderSummaryDto>>;
public record SwapOutboundOrderItemCommand(long OrderId, SwapOutboundOrderItemDto Dto) : IRequest<Result<OutboundOrderDetailDto>>;
public record DeleteOutboundOrderCommand(long Id) : IRequest<Result<bool>>;
public record ConfirmOutboundRestockCommand(long Id) : IRequest<Result<bool>>;

public sealed class UpdateOutboundOrderCommandHandler : IRequestHandler<UpdateOutboundOrderCommand, Result<OutboundOrderSummaryDto>>
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService? _currentUser;
    private readonly IUserRepository? _users;
    private readonly IRepairDetailRepository? _repairDetails;
    private readonly IRepairPartRepository? _repairParts;
    public UpdateOutboundOrderCommandHandler(IUnitOfWork uow, ICurrentUserService? currentUser = null, IUserRepository? users = null,
        IRepairDetailRepository? repairDetails = null, IRepairPartRepository? repairParts = null)
    { _uow = uow; _currentUser = currentUser; _users = users; _repairDetails = repairDetails; _repairParts = repairParts; }

    public async Task<Result<OutboundOrderSummaryDto>> Handle(UpdateOutboundOrderCommand request, CancellationToken cancellationToken)
    {
        var order = await _uow.OutboundOrders.GetByIdAsync(request.Id, cancellationToken);
        if (order is null) return Result<OutboundOrderSummaryDto>.Failure("Không tìm thấy đơn xuất kho", 404);
        var code = request.Dto.OrderCode.Trim();
        if (await _uow.OutboundOrders.CodeExistsAsync(code, request.Id, cancellationToken))
            return Result<OutboundOrderSummaryDto>.Failure("Mã phiếu xuất đã tồn tại", 409);

        if (order.Status is "PendingDispatch" or "Dispatched" or "Completed" or "Failed" or "Cancelled" || order.DispatchOrder is not null)
            return Result<OutboundOrderSummaryDto>.Failure("Đơn đã kết thúc; không thể chỉnh sửa luồng kho", 409);
        var oldStatus = order.Status;
        var newStatus = request.Dto.Status.Trim().ToLowerInvariant() switch
        {
            "draft" => "Draft", "pendingreview" => "PendingReview", "pending_review" => "PendingReview",
            "assigned" => "Assigned", "picking" => "Picking", "inspected" => "Inspected",
            "completed" => "Completed", "cancelled" => "Cancelled", _ => request.Dto.Status.Trim()
        };
        if (oldStatus == "PendingReview" && newStatus is "Picking" or "Inspected" or "Completed")
            return Result<OutboundOrderSummaryDto>.Failure("Owner cần phân công phần hàng bổ sung trước khi nhân viên tiếp tục soạn hàng", 409);

        // Older supplemental tasks only recorded the handover code in Notes.
        // Restore their association before assigning or reviewing the order so
        // a completed preparation is not replaced by another technician task.
        if (_uow.OrderHandovers != null && order.Items.Any(item => !item.RepairOrderId.HasValue))
        {
            var handover = await _uow.OrderHandovers.GetByOutboundOrderIdAsync(order.OutboundOrderId, cancellationToken);
            var repairs = await _uow.RepairOrders.GetByInstrumentIdsAsync(
                order.Items.Select(item => item.InstrumentId).Distinct().ToList(), cancellationToken);
            foreach (var item in order.Items.Where(item => !item.RepairOrderId.HasValue
                && !item.ReplacedByItemId.HasValue
                && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true))
                item.RepairOrderId = GetOutboundOrderByIdQueryHandler.FindLinkedRepairOrder(
                    order, item, repairs, handover?.HandoverCode)?.RepairOrderId;
        }

        if (string.Equals(newStatus, "Assigned", StringComparison.OrdinalIgnoreCase))
        {
            if (!order.AssignedTo.HasValue && (!request.Dto.AssignedTo.HasValue || request.Dto.AssignedTo.Value <= 0))
            {
                return Result<OutboundOrderSummaryDto>.Failure("Vui lòng phân công nhân viên phụ trách trước khi duyệt đơn", 400);
            }
        }


        var now = DateTime.UtcNow;
        var actor = _currentUser?.UserId ?? order.CreatedBy;
        var newlyMissingItems = new List<OutboundOrderItem>();
        var newlyPickedItems = new List<OutboundOrderItem>();

        if (request.Dto.Items is not null && request.Dto.Items.Count > 0)
        {
            foreach (var itemDto in request.Dto.Items)
            {
                var item = order.Items.FirstOrDefault(i => i.OutboundOrderItemId == itemDto.OutboundOrderItemId);
                if (item is not null)
                {
                    var wasMissing = InventoryLifecycle.IsLostReport(item.Status);
                    var requestedInspection = itemDto.Status?.Trim().ToLowerInvariant();
                    if (requestedInspection == "pass"
                        && (!item.InventoryTransactionId.HasValue
                            || !string.Equals(item.Status, "pass", StringComparison.OrdinalIgnoreCase)
                            || !string.Equals(item.Instrument?.Status, "Reserved", StringComparison.OrdinalIgnoreCase)))
                        newlyPickedItems.Add(item);
                    var canSyncCompletedRepair = false;
                    if (item.RepairOrderId.HasValue && requestedInspection is "pass" or "unrepairable"
                        && !string.Equals(item.Status, requestedInspection, StringComparison.OrdinalIgnoreCase))
                    {
                        var repairOrder = await _uow.RepairOrders.GetByIdAsync(item.RepairOrderId.Value, cancellationToken);
                        var canReviseOutboundReview = repairOrder?.Status == "PENDING_REVIEW"
                            && repairOrder.Notes?.Contains("Báo cáo kiểm định chuẩn bị xuất kho", StringComparison.Ordinal) == true;
                        canSyncCompletedRepair = repairOrder?.Status == "COMPLETED" && requestedInspection == "pass";
                        if (repairOrder != null && repairOrder.Status is not ("PENDING" or "INSPECTING")
                            && !canReviseOutboundReview && !canSyncCompletedRepair)
                            return Result<OutboundOrderSummaryDto>.Failure("Báo cáo kiểm định đã được gửi hoặc đang xử lý; không thể cập nhật kết quả tại đơn xuất.", 409);

                        // Picking a completed repair confirms warehouse readiness;
                        // it does not revise the technician's report or its parts.
                        if (!canSyncCompletedRepair && _repairParts != null
                            && (await _repairParts.GetAllAsync(repairOrderId: item.RepairOrderId.Value, cancellationToken: cancellationToken)).Count > 0)
                            return Result<OutboundOrderSummaryDto>.Failure("Báo cáo kiểm định đã kèm linh kiện; không thể đổi trạng thái Đang kiểm định.", 409);
                    }
                    if (InventoryLifecycle.NormalizeCondition(item.Instrument?.Condition) == "Unrepairable"
                        && InventoryLifecycle.IsDamageReport(itemDto.Status))
                        return Result<OutboundOrderSummaryDto>.Failure("Nhạc cụ Chờ thanh lý chỉ được chọn Đạt hoặc Mất", 400);
                    if (oldStatus == "Inspected" && (!string.Equals(item.Status, itemDto.Status, StringComparison.OrdinalIgnoreCase)
                        || !string.Equals(item.Notes?.Trim() ?? "", itemDto.Notes?.Trim() ?? "", StringComparison.Ordinal))
                        && !canSyncCompletedRepair)
                        return Result<OutboundOrderSummaryDto>.Failure("Kết quả soạn hàng đã gửi; không thể thay đổi khi duyệt xuất", 409);
                    item.Status = itemDto.Status;
                    item.Notes = itemDto.Notes;
                    if (InventoryLifecycle.IsLostReport(itemDto.Status)
                        && (!wasMissing || !string.Equals(item.Instrument?.Status, "Lost", StringComparison.OrdinalIgnoreCase)))
                        newlyMissingItems.Add(item);
                }
            }
        }

        var instrumentsToAdd = new List<PianoBeauty.Domain.Entities.Instrument>();
        var itemsToRemove = new List<PianoBeauty.Domain.Entities.OutboundOrderItem>();

        if (request.Dto.InstrumentIds is not null)
        {
            var newIds = request.Dto.InstrumentIds.Distinct().ToList();
            var currentIds = order.Items.Where(x => !x.ReplacedByItemId.HasValue
                && x.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true)
                .Select(x => x.InstrumentId).ToList();

            var idsToRemove = currentIds.Except(newIds).ToList();
            var idsToAdd = newIds.Except(currentIds).ToList();

            foreach (var id in idsToRemove)
            {
                var item = order.Items.First(x => x.InstrumentId == id && !x.ReplacedByItemId.HasValue
                    && x.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true);
                itemsToRemove.Add(item);
            }

            foreach (var id in idsToAdd)
            {
                var instrument = await _uow.Instruments.GetByIdAsync(id);
                if (instrument is null) return Result<OutboundOrderSummaryDto>.Failure($"Không tìm thấy nhạc cụ ID {id}", 404);
                if (!InventoryLifecycle.CanIssue(instrument))
                    return Result<OutboundOrderSummaryDto>.Failure($"Nhạc cụ '{instrument.InventoryNumber}' không sẵn sàng để xuất kho", 409);
                
                instrumentsToAdd.Add(instrument);
            }
        }

        if (instrumentsToAdd.Count > 0)
        {
            var older = InventoryLifecycle.FindFifoViolation(await _uow.Instruments.GetAllAsync(), instrumentsToAdd);
            if (older != null) return Result<OutboundOrderSummaryDto>.Failure($"FIFO: cần ưu tiên nhạc cụ có Serial '{older.SerialNumber ?? "Chưa có serial"}' nhập kho trước", 409);
        }
        if (newStatus is "Inspected" or "Completed" && order.Items.Any(i => !i.ReplacedByItemId.HasValue
            && i.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true
            && InventoryLifecycle.NormalizeCondition(i.Instrument?.Condition) == "Unrepairable"
            && InventoryLifecycle.IsDamageReport(i.Status)))
            return Result<OutboundOrderSummaryDto>.Failure("Nhạc cụ Chờ thanh lý chỉ được chọn Đạt hoặc Mất", 400);
        if (newStatus == "Inspected")
        {
            static bool HasFinalInspection(string? status) =>
                string.Equals(status, "pass", StringComparison.OrdinalIgnoreCase)
                || string.Equals(status, "unrepairable", StringComparison.OrdinalIgnoreCase)
                || InventoryLifecycle.IsLostReport(status)
                || InventoryLifecycle.IsDamageReport(status);

            var allInstrumentResultsCompleted = true;
            foreach (var item in order.Items.Where(i => !i.ReplacedByItemId.HasValue
                && i.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true))
            {
                if (HasFinalInspection(item.Status)) continue;
                // RepairOrder COMPLETED chỉ có nghĩa đàn đã sẵn sàng để kho
                // nhặt. Không được coi đó là kết quả soạn hàng; từng dòng vẫn
                // phải được Warehouse Staff xác nhận pass/Đã nhặt.
                allInstrumentResultsCompleted = false;
                break;
            }

            var allAccessoryResultsCompleted = true;
            if (_uow.OrderHandovers != null)
            {
                var handover = await _uow.OrderHandovers.GetByOutboundOrderIdAsync(order.OutboundOrderId, cancellationToken);
                var accessoryItems = handover?.Items.Where(i => i.AccessoryId.HasValue
                    && i.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true).ToList() ?? [];
                var reportedAccessoryIds = (request.Dto.AccessoryItems ?? [])
                    .Where(i => i.Status?.Trim().ToLowerInvariant() is "pass" or "missing")
                    .Select(i => i.OrderHandoverItemId)
                    .ToHashSet();
                allAccessoryResultsCompleted = accessoryItems.All(i => reportedAccessoryIds.Contains(i.OrderHandoverItemId));
            }

            // Lưu phần kết quả vừa gửi nhưng chỉ kết thúc soạn hàng khi toàn bộ
            // đàn (bao gồm phần KTV) và phụ kiện đều đã có kết quả cuối cùng.
            if (!allInstrumentResultsCompleted || !allAccessoryResultsCompleted)
                newStatus = "Picking";
        }
        if (newStatus == "Completed")
        {
            if (oldStatus != "Inspected") return Result<OutboundOrderSummaryDto>.Failure("Đơn chưa được soạn và báo cáo kiểm xuất", 409);
            var activeItems = order.Items.Where(i => !i.ReplacedByItemId.HasValue && !itemsToRemove.Contains(i)
                && i.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true).ToList();
            if (activeItems.Any(i => !string.Equals(i.Status, "pass", StringComparison.OrdinalIgnoreCase)
                && !string.Equals(i.Status, "unrepairable", StringComparison.OrdinalIgnoreCase)
                && !InventoryLifecycle.IsLostReport(i.Status) && !InventoryLifecycle.IsDamageReport(i.Status)))
                return Result<OutboundOrderSummaryDto>.Failure("Cần báo cáo kết quả soạn cho tất cả sản phẩm", 409);
            var exportable = activeItems.Where(i => string.Equals(i.Status, "pass", StringComparison.OrdinalIgnoreCase)).ToList();
            if (exportable.Count == 0)
                return Result<OutboundOrderSummaryDto>.Failure("Cần ít nhất 1 sản phẩm Đủ trong kết quả soạn hàng mới được duyệt xuất", 409);
            if (instrumentsToAdd.Count > 0)
                return Result<OutboundOrderSummaryDto>.Failure("Sản phẩm thay thế phải được soạn lại trước khi duyệt xuất", 409);
            foreach (var item in exportable)
            {
                var instrument = item.Instrument ?? await _uow.Instruments.GetByIdAsync(item.InstrumentId);
                if (instrument?.Status is not ("Reserved" or "Available" or "Repaired" or "Under-repair" or "Out-for-repair"))
                    return Result<OutboundOrderSummaryDto>.Failure("Sản phẩm không còn được giữ cho đơn xuất", 409);
            }
        }
        if (itemsToRemove.Any(i => InventoryLifecycle.IsLostReport(i.Status) || InventoryLifecycle.IsDamageReport(i.Status)))
            return Result<OutboundOrderSummaryDto>.Failure("Dùng thao tác Đổi sản phẩm để giữ báo cáo và lịch sử đàn mất/hỏng", 409);
        if ((instrumentsToAdd.Count > 0 || itemsToRemove.Count > 0) && !string.Equals(oldStatus, "PendingReview", StringComparison.OrdinalIgnoreCase) && !string.Equals(newStatus, "PendingReview", StringComparison.OrdinalIgnoreCase)) newStatus = "Assigned";
        order.OrderCode = code;
        order.OutboundDate = request.Dto.OutboundDate;
        order.Status = newStatus;
        var savedDeliveryInfo = OrderHandoverDeliveryInfo.Read(order.Remarks);
        order.Remarks = request.Dto.Remarks?.Trim();
        if (savedDeliveryInfo != null && OrderHandoverDeliveryInfo.Read(order.Remarks) == null)
            order.Remarks = OrderHandoverDeliveryInfo.Write(order.Remarks, savedDeliveryInfo);
        order.Revision++;

        if (request.Dto.AssignedTo.HasValue && request.Dto.AssignedTo.Value > 0 && _users != null)
        {
            var targetStaff = await _users.GetByIdAsync(request.Dto.AssignedTo.Value, cancellationToken);
            if (targetStaff is null || !targetStaff.IsActive)
                return Result<OutboundOrderSummaryDto>.Failure("Nhân viên được phân công không hợp lệ", 400);

            if (targetStaff.Role.RoleCode is not ("WAREHOUSE_STAFF" or "STAFF" or "REPAIR_TECHNICIAN" or "TECHNICIAN"))
                return Result<OutboundOrderSummaryDto>.Failure("Nhân viên phụ trách đơn xuất phải là Nhân viên kho hoặc Kỹ thuật viên", 400);

            order.AssignedTo = targetStaff.UserId;
            order.AssignedStaff = targetStaff;
        }

        User? targetTechnician = null;
        if (request.Dto.TechnicianId.HasValue && request.Dto.TechnicianId.Value > 0 && _users != null)
        {
            targetTechnician = await _users.GetByIdAsync(request.Dto.TechnicianId.Value, cancellationToken);
            if (targetTechnician is null || !targetTechnician.IsActive || targetTechnician.Role.RoleCode is not ("REPAIR_TECHNICIAN" or "TECHNICIAN"))
                return Result<OutboundOrderSummaryDto>.Failure("Kỹ thuật viên sửa chữa được chỉ định không hợp lệ", 400);
        }

        if (string.Equals(newStatus, "Picking", StringComparison.OrdinalIgnoreCase) && _currentUser?.UserId != null && _users != null)
        {
            var currentActor = await _users.GetByIdAsync(_currentUser.UserId.Value, cancellationToken);
            if (currentActor?.Role?.RoleCode is ("WAREHOUSE_STAFF" or "STAFF"))
            {
                order.AssignedTo = currentActor.UserId;
                order.AssignedStaff = currentActor;
            }
        }
        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            await UpdateOrderHandoverCommandHandler.ReleaseRemovedPianosAsync(_uow, order, ct);
            foreach (var missingItem in newlyMissingItems)
            {
                var instrument = missingItem.Instrument ?? await _uow.Instruments.GetByIdAsync(missingItem.InstrumentId);
                if (instrument is null) continue;
                var previousLocationId = instrument.LocationId ?? missingItem.FromLocationId;
                instrument.Status = "Lost";
                instrument.LocationId = null;
                instrument.UpdatedAt = now;
                await _uow.InventoryTransactions.AddAsync(new InventoryTransaction
                {
                    InstrumentId = instrument.InstrumentId,
                    TransactionType = "Adjustment",
                    FromLocationId = previousLocationId,
                    ToLocationId = null,
                    ReferenceType = "OutboundMissingReport",
                    ReferenceId = order.OutboundOrderId,
                    PerformedBy = actor,
                    TransactionDate = now,
                    Notes = $"Warehouse Staff báo mất/thiếu khi soạn phiếu {order.OrderCode}. {missingItem.Notes}".Trim()
                }, ct);
                await _uow.Instruments.UpdateAsync(instrument, ct);
            }
            foreach (var pickedItem in newlyPickedItems.Where(item => !newlyMissingItems.Contains(item)))
            {
                var instrument = pickedItem.Instrument ?? await _uow.Instruments.GetByIdAsync(pickedItem.InstrumentId);
                if (instrument is null) continue;

                var currentLocationId = instrument.LocationId ?? pickedItem.FromLocationId;
                pickedItem.FromLocationId = currentLocationId;
                instrument.Status = "Reserved";
                instrument.UpdatedAt = now;
                var transaction = await _uow.InventoryTransactions.AddAsync(new InventoryTransaction
                {
                    InstrumentId = instrument.InstrumentId,
                    TransactionType = "PickingCompleted",
                    FromLocationId = currentLocationId,
                    ToLocationId = null,
                    ReferenceType = "OutboundOrder",
                    ReferenceId = order.OutboundOrderId,
                    PerformedBy = actor,
                    TransactionDate = now,
                    Notes = $"Warehouse Staff đã nhặt hàng và báo Đạt cho phiếu {order.OrderCode}; sản phẩm chuyển sang Chờ xuất."
                }, ct);
                pickedItem.InventoryTransactionId = transaction.InventoryTransactionId;
                await _uow.Instruments.UpdateAsync(instrument, ct);
            }
            if (request.Dto.AccessoryItems is { Count: > 0 } && _uow.OrderHandovers != null)
            {
                var handover = await _uow.OrderHandovers.GetByOutboundOrderIdAsync(order.OutboundOrderId, ct);
                if (handover != null)
                {
                    foreach (var accessoryDto in request.Dto.AccessoryItems)
                    {
                        var handoverItem = handover.Items.FirstOrDefault(i =>
                            i.OrderHandoverItemId == accessoryDto.OrderHandoverItemId && i.AccessoryId.HasValue);
                        if (handoverItem == null) continue;

                        var status = accessoryDto.Status?.Trim().ToLowerInvariant();
                        if (status is not ("pass" or "missing")) continue;
                        if (status == "missing" && (!accessoryDto.AvailableQuantity.HasValue
                            || accessoryDto.AvailableQuantity.Value < 0
                            || accessoryDto.AvailableQuantity.Value >= handoverItem.Quantity))
                            throw new InvalidOperationException("Số lượng phụ kiện đang có không hợp lệ.");

                        var available = status == "pass" ? handoverItem.Quantity : accessoryDto.AvailableQuantity!.Value;
                        var marker = $"[OUTBOUND_PICKING:status={status};available={available}]";
                        handoverItem.Notes = string.IsNullOrWhiteSpace(accessoryDto.Notes)
                            ? marker
                            : $"{marker}\n{accessoryDto.Notes.Trim()}";
                    }
                    handover.UpdatedAt = now;
                    await _uow.OrderHandovers.UpdateAsync(handover, ct);
                }
            }

            if (_repairDetails != null && request.Dto.Items is not null)
            {
                foreach (var itemDto in request.Dto.Items.Where(x => x.Status?.Trim().ToLowerInvariant() is "pass" or "unrepairable"))
                {
                    var item = order.Items.FirstOrDefault(i => i.OutboundOrderItemId == itemDto.OutboundOrderItemId);
                    if (item?.RepairOrderId.HasValue != true) continue;
                    var repairOrder = await _uow.RepairOrders.GetByIdAsync(item!.RepairOrderId!.Value, ct);
                    var canReviseOutboundReview = repairOrder?.Status == "PENDING_REVIEW"
                        && repairOrder.Notes?.Contains("Báo cáo kiểm định chuẩn bị xuất kho", StringComparison.Ordinal) == true;
                    if (repairOrder == null || (repairOrder.Status is not ("PENDING" or "INSPECTING") && !canReviseOutboundReview)) continue;

                    var result = itemDto.Status!.Trim().ToLowerInvariant();
                    var details = await _repairDetails.GetAllAsync(repairOrderId: repairOrder.RepairOrderId, cancellationToken: ct);
                    var marker = $"OUTBOUND_INSPECTION:{item.OutboundOrderItemId}";
                    var existingDetail = details.FirstOrDefault(d => d.Notes?.Contains(marker, StringComparison.Ordinal) == true);
                    if (existingDetail == null)
                    {
                        await _repairDetails.AddAsync(new RepairDetail
                        {
                            RepairOrderId = repairOrder.RepairOrderId,
                            RepairType = result == "pass" ? "INSPECTION_PASS" : "UNREPAIRABLE",
                            Description = result == "pass"
                                ? "Kiểm định chuẩn bị xuất kho: Đạt, không yêu cầu linh kiện."
                                : "Kiểm định chuẩn bị xuất kho: Không thể sửa chữa.",
                            Status = "PENDING_REVIEW",
                            Notes = marker,
                            CreatedAt = now,
                            UpdatedAt = now
                        }, ct);
                    }
                    else
                    {
                        existingDetail.RepairType = result == "pass" ? "INSPECTION_PASS" : "UNREPAIRABLE";
                        existingDetail.Description = result == "pass"
                            ? "Kiểm định chuẩn bị xuất kho: Đạt, không yêu cầu linh kiện."
                            : "Kiểm định chuẩn bị xuất kho: Không thể sửa chữa.";
                        existingDetail.Status = "PENDING_REVIEW";
                        await _repairDetails.UpdateAsync(existingDetail, ct);
                    }
                    repairOrder.Status = "PENDING_REVIEW";
                    repairOrder.Notes = result == "pass"
                        ? "Báo cáo kiểm định chuẩn bị xuất kho: Đạt (không kèm linh kiện)."
                        : "Báo cáo kiểm định chuẩn bị xuất kho: Không thể sửa chữa.";
                    repairOrder.UpdatedAt = now;
                    await _uow.RepairOrders.UpdateAsync(repairOrder, ct);
                }
            }
            if (request.Dto.InstrumentIds is not null)
            {
                foreach (var item in itemsToRemove)
                {
                    if (item.RepairOrderId.HasValue)
                    {
                        var repair = await _uow.RepairOrders.GetByIdAsync(item.RepairOrderId.Value, ct);
                        if (repair != null)
                        {
                            await RepairCancellation.ApplyAsync(repair,
                                $"Sản phẩm đã bị bỏ khỏi phiếu xuất {order.OrderCode}.", _repairParts, ct);
                            await _uow.RepairOrders.UpdateAsync(repair, ct);
                        }
                    }
                    var instrument = item.Instrument ?? await _uow.Instruments.GetByIdAsync(item.InstrumentId);
                    if (string.Equals(item.Status, "pass", StringComparison.OrdinalIgnoreCase))
                    {
                        item.Status = "restock_pending";
                        item.Notes = string.IsNullOrWhiteSpace(item.Notes)
                            ? "[REMOVED_FROM_HANDOVER]"
                            : $"{item.Notes}\n[REMOVED_FROM_HANDOVER]";
                        continue;
                    }

                    item.Status = null;
                    item.Notes = $"{item.Notes}\n[REMOVED_FROM_HANDOVER]\n[RELEASED_FROM_HANDOVER]";
                    if (instrument is not null && string.Equals(instrument.Status, "Reserved", StringComparison.OrdinalIgnoreCase))
                    {
                        var condNorm = InventoryLifecycle.NormalizeCondition(instrument.Condition);
                        instrument.Status = condNorm == "Unrepairable" ? "PendingDisposal" : (condNorm == "Used" ? "Out-for-repair" : "Available");
                        instrument.UpdatedAt = now;
                        await _uow.Instruments.UpdateAsync(instrument, ct);
                    }
                }

                await UpdateOrderHandoverCommandHandler.ReleaseRemovedPianosAsync(_uow, order, ct);
                foreach (var instrument in instrumentsToAdd)
                {
                    var condNorm = InventoryLifecycle.NormalizeCondition(instrument.Condition);
                    var requiresInspection = condNorm is "Used" or "Repaired";

                    long? repairOrderId = null;
                    if (requiresInspection)
                    {
                        var repairOrder = new PianoBeauty.Domain.Entities.RepairOrder
                        {
                            InstrumentId = instrument.InstrumentId,
                            TechnicianId = targetTechnician?.UserId ?? (order.AssignedStaff?.Role?.RoleCode is ("REPAIR_TECHNICIAN" or "TECHNICIAN") ? (order.AssignedTo ?? actor) : actor),
                            Status = "PENDING",
                            Notes = null,
                            CreatedAt = now,
                            UpdatedAt = now
                        };
                        await _uow.RepairOrders.AddAsync(repairOrder, ct);
                        repairOrderId = repairOrder.RepairOrderId;
                    }

                    var historicalItem = order.Items.FirstOrDefault(item => item.InstrumentId == instrument.InstrumentId
                        && !item.ReplacedByItemId.HasValue
                        && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) == true);
                    if (historicalItem != null)
                    {
                        historicalItem.Status = null;
                        historicalItem.RepairOrderId = repairOrderId;
                        historicalItem.FromLocationId = instrument.LocationId!.Value;
                        historicalItem.SalePrice = instrument.SellingPrice;
                        historicalItem.Notes = null;
                    }
                    else order.Items.Add(new PianoBeauty.Domain.Entities.OutboundOrderItem
                    {
                        InstrumentId = instrument.InstrumentId,
                        FromLocationId = instrument.LocationId!.Value,
                        SalePrice = instrument.SellingPrice,
                        RepairOrderId = repairOrderId
                    });
                    instrument.Status = "Reserved";
                    instrument.UpdatedAt = now;
                    await _uow.Instruments.UpdateAsync(instrument, ct);
                }
            }

            if (string.Equals(newStatus, "Assigned", StringComparison.OrdinalIgnoreCase))
            {
                foreach (var item in order.Items.Where(i => !i.ReplacedByItemId.HasValue && !itemsToRemove.Contains(i)
                    && i.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true))
                {
                    if (!item.RepairOrderId.HasValue)
                    {
                        var inst = item.Instrument ?? await _uow.Instruments.GetByIdAsync(item.InstrumentId);
                        if (inst != null)
                        {
                            var condNorm = InventoryLifecycle.NormalizeCondition(inst.Condition);
                            var requiresInspection = condNorm is "Used" or "Repaired";
                            if (requiresInspection)
                            {
                                long techId = targetTechnician?.UserId
                                    ?? (order.AssignedStaff?.Role?.RoleCode is ("REPAIR_TECHNICIAN" or "TECHNICIAN") ? (order.AssignedTo ?? actor) : actor);

                                var repairOrder = new PianoBeauty.Domain.Entities.RepairOrder
                                {
                                    InstrumentId = inst.InstrumentId,
                                    TechnicianId = techId,
                                    Status = "PENDING",
                                    Notes = null,
                                    CreatedAt = now,
                                    UpdatedAt = now
                                };
                                await _uow.RepairOrders.AddAsync(repairOrder, ct);
                                item.RepairOrderId = repairOrder.RepairOrderId;
                            }
                        }
                    }
                    else if (targetTechnician != null)
                    {
                        var existingRo = await _uow.RepairOrders.GetByIdAsync(item.RepairOrderId.Value, ct);
                        if (existingRo?.Status == "PENDING")
                        {
                            existingRo.TechnicianId = targetTechnician.UserId;
                            existingRo.UpdatedAt = now;
                            await _uow.RepairOrders.UpdateAsync(existingRo, ct);
                        }
                    }
                }

                if (_uow.OrderHandovers != null)
                {
                    var handover = await _uow.OrderHandovers.GetByOutboundOrderIdAsync(order.OutboundOrderId, ct);
                    if (handover != null) UpdateOrderHandoverCommandHandler.SplitUncheckedAccessoryIncrease(handover);
                    if (handover != null && handover.Status != "WAITING_PICKING")
                    {
                        handover.Status = "WAITING_PICKING";
                        handover.UpdatedAt = now;
                        await _uow.OrderHandovers.UpdateAsync(handover, ct);
                    }
                }
            }

            if (string.Equals(newStatus, "Completed", StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(oldStatus, "Completed", StringComparison.OrdinalIgnoreCase))
            {
                if (_repairDetails != null)
                {
                    foreach (var inspectedItem in order.Items.Where(i => i.RepairOrderId.HasValue
                        && (string.Equals(i.Status, "pass", StringComparison.OrdinalIgnoreCase)
                            || string.Equals(i.Status, "unrepairable", StringComparison.OrdinalIgnoreCase))))
                    {
                        var repairOrder = await _uow.RepairOrders.GetByIdAsync(inspectedItem.RepairOrderId!.Value, ct);
                        if (repairOrder == null) continue;
                        var relatedDetails = await _repairDetails.GetAllAsync(repairOrderId: repairOrder.RepairOrderId, cancellationToken: ct);
                        foreach (var report in relatedDetails.Where(d => d.Status == "PENDING_REVIEW"))
                        {
                            report.Status = "COMPLETED";
                            report.UpdatedAt = now;
                            await _repairDetails.UpdateAsync(report, ct);
                        }
                        var inspectedInstrument = inspectedItem.Instrument ?? await _uow.Instruments.GetByIdAsync(inspectedItem.InstrumentId);
                        if (string.Equals(inspectedItem.Status, "unrepairable", StringComparison.OrdinalIgnoreCase))
                        {
                            repairOrder.Status = "UNREPAIRABLE";
                            if (inspectedInstrument != null)
                            {
                                inspectedInstrument.Condition = "Unrepairable";
                                inspectedInstrument.Status = "PendingDisposal";
                            }
                        }
                        else
                        {
                            repairOrder.Status = "COMPLETED";
                            repairOrder.CompletionDate = now;
                            if (inspectedInstrument != null)
                            {
                                inspectedInstrument.Condition = "Repaired";
                                inspectedInstrument.Status = "Repaired";
                            }
                        }
                        repairOrder.UpdatedAt = now;
                        await _uow.RepairOrders.UpdateAsync(repairOrder, ct);
                        if (inspectedInstrument != null)
                        {
                            inspectedInstrument.UpdatedAt = now;
                            await _uow.Instruments.UpdateAsync(inspectedInstrument, ct);
                        }
                    }
                }
                foreach (var item in order.Items)
                {
                    // InventoryTransactionId may already point at the picking or
                    // repair transaction.  It does not mean that the passed item
                    // must be excluded from dispatch.  Only replacement-history
                    // and rows removed by Sale are not part of the shipment.
                    if (item.ReplacedByItemId.HasValue
                        || item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) == true) continue;
                    var instrument = item.Instrument ?? await _uow.Instruments.GetByIdAsync(item.InstrumentId);
                    if (instrument is not null && !string.Equals(instrument.Status, "Sold", StringComparison.OrdinalIgnoreCase) && !string.Equals(instrument.Status, "Lost", StringComparison.OrdinalIgnoreCase))
                    {
                        var itemStatus = item.Status?.Trim().ToLowerInvariant();

                        if (InventoryLifecycle.IsLostReport(itemStatus))
                        {
                            item.WasIssued = false;
                            // Missing / Lost instrument during outbound inspection
                            instrument.Status = "Lost";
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
                                FromLocationId = item.FromLocationId,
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
                        else if (InventoryLifecycle.IsDamageReport(itemStatus))
                        {
                            item.WasIssued = false;
                            instrument.Condition = "Used";
                            instrument.Status = "Out-for-repair";
                            instrument.LocationId = item.FromLocationId;
                            instrument.UpdatedAt = now;
                            var tx = await _uow.InventoryTransactions.AddAsync(new PianoBeauty.Domain.Entities.InventoryTransaction
                            {
                                InstrumentId = instrument.InstrumentId, TransactionType = "Adjustment",
                                FromLocationId = item.FromLocationId, ToLocationId = item.FromLocationId,
                                ReferenceType = "OutboundOrder", ReferenceId = order.OutboundOrderId,
                                PerformedBy = actor, TransactionDate = now, Notes = item.Notes ?? "Trầy xước khi soạn hàng; chờ sửa chữa"
                            }, ct);
                            item.InventoryTransactionId = tx.InventoryTransactionId;
                            await _uow.Instruments.UpdateAsync(instrument, ct);
                        }
                        else if (string.Equals(itemStatus, "pass", StringComparison.OrdinalIgnoreCase))
                        {
                            // Standard item export
                            item.WasIssued = true;
                            item.IssuedCondition = InventoryLifecycle.NormalizeCondition(instrument.Condition);
                            item.CostPrice = instrument.CurrentCostPrice;
                            instrument.Status = "Dispatching";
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
                                FromLocationId = item.FromLocationId,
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
                    if (item.RepairOrderId.HasValue)
                    {
                        var repairOrder = await _uow.RepairOrders.GetByIdAsync(item.RepairOrderId.Value, ct);
                        if (repairOrder != null)
                        {
                            await RepairCancellation.ApplyAsync(repairOrder,
                                $"Phiếu xuất {order.OrderCode} đã hủy.", _repairParts, ct);
                            await _uow.RepairOrders.UpdateAsync(repairOrder, ct);
                        }
                    }
                    var instrument = item.Instrument ?? await _uow.Instruments.GetByIdAsync(item.InstrumentId);
                    if (instrument is not null && string.Equals(item.Status, "pass", StringComparison.OrdinalIgnoreCase)
                        && (!item.WasIssued || oldStatus == "PendingDispatch"))
                    {
                        item.Status = "restock_pending";
                        instrument.Status = "AwaitingRestock";
                        instrument.UpdatedAt = now;
                        await _uow.Instruments.UpdateAsync(instrument, ct);
                    }
                    else if (instrument is not null && string.Equals(instrument.Status, "Reserved", StringComparison.OrdinalIgnoreCase))
                    {
                        var condNorm = InventoryLifecycle.NormalizeCondition(instrument.Condition);
                        instrument.Status = condNorm == "Unrepairable" ? "PendingDisposal" : (condNorm == "Used" ? "Out-for-repair" : "Available");
                        instrument.UpdatedAt = now;
                        await _uow.Instruments.UpdateAsync(instrument, ct);
                    }
                }

                if (_uow.OrderHandovers != null)
                {
                    var handover = await _uow.OrderHandovers.GetByOutboundOrderIdAsync(order.OutboundOrderId, ct);
                    if (handover != null && handover.Status != "CANCELLED")
                    {
                        handover.Status = "CANCELLED";
                        handover.UpdatedAt = now;
                        await _uow.OrderHandovers.UpdateAsync(handover, ct);
                    }
                }
            }

            if (order.Status == "Assigned" && itemsToRemove.Count > 0 && instrumentsToAdd.Count == 0)
            {
                var remainingRepairs = await _uow.RepairOrders.GetByInstrumentIdsAsync(
                    order.Items.Select(item => item.InstrumentId).Distinct().ToList(), ct);
                if (OutboundRepairReadiness.IsReady(order, remainingRepairs))
                {
                    order.Status = "Picking";
                    if (_uow.OrderHandovers != null)
                    {
                        var readyHandover = await _uow.OrderHandovers.GetByOutboundOrderIdAsync(order.OutboundOrderId, ct);
                        if (readyHandover != null)
                        {
                            readyHandover.Status = "PICKING";
                            readyHandover.UpdatedAt = now;
                            await _uow.OrderHandovers.UpdateAsync(readyHandover, ct);
                        }
                    }
                }
            }
            if (newStatus == "Completed")
            {
                order.Status = "PendingDispatch";
                order.DispatchOrder = new PianoBeauty.Domain.Entities.DispatchOrder
                {
                    OutboundOrder = order, OutboundOrderId = order.OutboundOrderId,
                    CreatedAt = now, UpdatedAt = now
                };

                if (_uow.OrderHandovers != null)
                {
                    var handover = await _uow.OrderHandovers.GetByOutboundOrderIdAsync(order.OutboundOrderId, ct);
                    if (handover != null && handover.Status != "DISPATCHED")
                    {
                        handover.Status = "DISPATCHED";
                        handover.UpdatedAt = now;
                        await _uow.OrderHandovers.UpdateAsync(handover, ct);
                    }
                }
            }
            await _uow.OutboundOrders.UpdateAsync(order, ct);
            await _uow.SaveChangesAsync(ct);
        }, cancellationToken);

        return Result<OutboundOrderSummaryDto>.Success(GetOutboundOrdersQueryHandler.Map(order));
    }
}

public sealed class ConfirmOutboundRestockCommandHandler : IRequestHandler<ConfirmOutboundRestockCommand, Result<bool>>
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;
    public ConfirmOutboundRestockCommandHandler(IUnitOfWork uow, ICurrentUserService currentUser)
    { _uow = uow; _currentUser = currentUser; }

    public async Task<Result<bool>> Handle(ConfirmOutboundRestockCommand request, CancellationToken cancellationToken)
    {
        var order = await _uow.OutboundOrders.GetByIdAsync(request.Id, cancellationToken);
        if (order is null) return Result<bool>.Failure("Không tìm thấy đơn xuất kho", 404);
        // Accept legacy cancelled rows that were persisted as "pass" before the
        // cancellation flow introduced restock_pending.  This makes existing
        // cancelled orders actionable without rewriting history in the database.
        bool WasReportedMissing(OutboundOrderItem item)
        {
            if (InventoryLifecycle.IsLostReport(item.Status)) return true;
            var code = item.Instrument?.SerialNumber ?? item.Instrument?.InventoryNumber;
            return !string.IsNullOrWhiteSpace(code)
                && (order.Remarks?.Contains($"[{code}: Còn thiếu", StringComparison.OrdinalIgnoreCase) == true
                    || order.Remarks?.Contains($"[{code}: Bị mất", StringComparison.OrdinalIgnoreCase) == true);
        }
        var pendingItems = order.Items.Where(item => !WasReportedMissing(item) && (
            string.Equals(item.Status, "restock_pending", StringComparison.OrdinalIgnoreCase)
            || (string.Equals(order.Status, "Cancelled", StringComparison.OrdinalIgnoreCase)
                && string.Equals(item.Status, "pass", StringComparison.OrdinalIgnoreCase)))).ToList();
        var handover = await _uow.OrderHandovers.GetByOutboundOrderIdAsync(order.OutboundOrderId, cancellationToken);
        var pendingAccessoryItems = handover?.Items.Where(item => item.AccessoryId.HasValue
            && item.Notes?.Contains("[RESTOCK_PENDING]", StringComparison.Ordinal) == true).ToList() ?? [];
        if (pendingItems.Count == 0 && pendingAccessoryItems.Count == 0)
            return Result<bool>.Failure("Không có sản phẩm chờ xếp lại kho", 409);

        var actor = _currentUser.UserId ?? order.CreatedBy;
        var now = DateTime.UtcNow;
        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            foreach (var item in pendingItems)
            {
                var instrument = item.Instrument ?? await _uow.Instruments.GetByIdAsync(item.InstrumentId);
                if (instrument is null) continue;
                // FromLocationId is the position captured when the outbound item was
                // created.  It is the source of truth for a cancelled pick: the
                // instrument may currently have no location (or a temporary staging
                // location), but it must be returned to its original shelf/bin.
                var currentLocationId = instrument.LocationId;
                var returnLocationId = item.FromLocationId;
                var returnLocation = await _uow.WarehouseLocations.GetByIdForUpdateAsync(returnLocationId, ct);
                var occupied = await _uow.Instruments.GetOccupiedLocationIdsAsync([returnLocationId], instrument.InstrumentId, ct);
                if (returnLocation?.IsActive != true || returnLocation.LocationType != "INSTRUMENT" || occupied?.Contains(returnLocationId) == true)
                    throw new BusinessRuleException("Không thể xếp lại vì ô giữ chỗ đã ngừng hoạt động hoặc đang được dùng cho đàn khác.");
                var condition = InventoryLifecycle.NormalizeCondition(instrument.Condition);
                instrument.Status = condition == "Unrepairable" ? "PendingDisposal" : "Available";
                instrument.LocationId = returnLocationId;
                instrument.UpdatedAt = now;
                item.Status = "restocked";
                item.Notes = string.IsNullOrWhiteSpace(item.Notes)
                    ? "Warehouse Staff đã xác nhận xếp lại đàn vào kho."
                    : $"{item.Notes}\nWarehouse Staff đã xác nhận xếp lại đàn vào kho.";
                await _uow.InventoryTransactions.AddAsync(new InventoryTransaction
                {
                    InstrumentId = instrument.InstrumentId,
                    TransactionType = "Restocked",
                    FromLocationId = currentLocationId,
                    ToLocationId = returnLocationId,
                    ReferenceType = string.Equals(order.Status, "Cancelled", StringComparison.OrdinalIgnoreCase)
                        ? "CancelledOutboundOrder" : "RemovedOutboundOrderItem",
                    ReferenceId = order.OutboundOrderId,
                    PerformedBy = actor,
                    TransactionDate = now,
                    Notes = string.Equals(order.Status, "Cancelled", StringComparison.OrdinalIgnoreCase)
                        ? $"Xác nhận xếp lại kho sau khi phiếu {order.OrderCode} bị hủy."
                        : $"Xác nhận xếp lại vị trí cũ sau khi sản phẩm bị xóa khỏi phiếu {order.OrderCode}."
                }, ct);
                await _uow.Instruments.UpdateAsync(instrument, ct);
            }
            foreach (var accessoryItem in pendingAccessoryItems)
            {
                var accessory = await _uow.Accessories.GetByIdAsync(accessoryItem.AccessoryId!.Value, ct);
                if (accessory is null) continue;
                accessory.StockQuantity = checked(accessory.StockQuantity + accessoryItem.Quantity);
                accessory.UpdatedAt = now;
                accessoryItem.Notes = accessoryItem.Notes!
                    .Replace("[RESTOCK_PENDING]", "[RESTOCKED]", StringComparison.Ordinal)
                    + "\nWarehouse Staff đã xác nhận hoàn lại phụ kiện vào kho.";
                await _uow.Accessories.UpdateAsync(accessory, ct);
            }
            if (handover != null && pendingAccessoryItems.Count > 0)
                await _uow.OrderHandovers.UpdateAsync(handover, ct);
            await _uow.OutboundOrders.UpdateAsync(order, ct);
            await _uow.SaveChangesAsync(ct);
        }, cancellationToken);
        return Result<bool>.Success(true);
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
        if (_uow.OrderHandovers != null && await _uow.OrderHandovers.GetByOutboundOrderIdAsync(request.Id, cancellationToken) != null)
            return Result<bool>.Failure("Đơn bàn giao phải được hủy để giữ lịch sử và thông báo cho Sale Staff", 409);
        if (order.Status == "Completed" || order.Items.Any(i => i.WasIssued))
            return Result<bool>.Failure("Không thể xóa đơn đã xuất; giữ lịch sử giao dịch và dùng luồng hoàn hàng", 409);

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
                        var condNorm = InventoryLifecycle.NormalizeCondition(instrument.Condition);
                        instrument.Status = condNorm == "Unrepairable" ? "PendingDisposal" : (condNorm == "Used" ? "Out-for-repair" : "Available");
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
    private readonly ICurrentUserService? _currentUser;
    public SwapOutboundOrderItemCommandHandler(IUnitOfWork uow, ICurrentUserService? currentUser = null) { _uow = uow; _currentUser = currentUser; }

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

        var awaitingReplacementPicking = order.Status == "Assigned" && order.Items.Any(i => i.ReplacedByItemId.HasValue);
        if (order.Status != "Inspected" && !awaitingReplacementPicking)
            return Result<OutboundOrderDetailDto>.Failure("Chỉ đổi sản phẩm sau khi nhân viên kho gửi kết quả soạn hàng", 409);

        if (!InventoryLifecycle.IsLostReport(targetItem.Status) && !InventoryLifecycle.IsDamageReport(targetItem.Status))
            return Result<OutboundOrderDetailDto>.Failure("Chỉ đổi sản phẩm được báo mất hoặc hư hỏng", 409);
        var targetInstrument = targetItem.Instrument ?? await _uow.Instruments.GetByIdAsync(targetItem.InstrumentId);
        if (targetInstrument is null)
            return Result<OutboundOrderDetailDto>.Failure("Không tìm thấy nhạc cụ cần thay thế", 404);
        var replacementInstrument = await _uow.Instruments.GetByIdAsync(request.Dto.ReplacementInstrumentId);
        if (replacementInstrument is null)
            return Result<OutboundOrderDetailDto>.Failure("Không tìm thấy nhạc cụ thay thế", 404);

        if (!InventoryLifecycle.CanIssue(replacementInstrument))
            return Result<OutboundOrderDetailDto>.Failure($"Nhạc cụ '{replacementInstrument.InventoryNumber}' không sẵn sàng trong kho", 409);

        var targetGroup = InventoryLifecycle.GetReplacementGroup(targetInstrument, reservedForOrder: true);
        if (targetGroup is null || targetGroup != InventoryLifecycle.GetReplacementGroup(replacementInstrument))
            return Result<OutboundOrderDetailDto>.Failure("Chỉ được đổi cùng nhóm: Đàn mới, Đàn cũ đã sửa chữa hoặc Chờ thanh lý", 409);
        if (order.Items.Any(i => i.InstrumentId == replacementInstrument.InstrumentId))
            return Result<OutboundOrderDetailDto>.Failure("Nhạc cụ thay thế đã có trong phiếu xuất hoặc lịch sử đổi đàn", 409);

        var older = InventoryLifecycle.FindFifoViolation(await _uow.Instruments.GetAllAsync(), [replacementInstrument]);
        if (older != null) return Result<OutboundOrderDetailDto>.Failure($"FIFO: cần ưu tiên nhạc cụ có Serial '{older.SerialNumber ?? "Chưa có serial"}' nhập kho trước", 409);
        var now = DateTime.UtcNow;
        var actor = _currentUser?.UserId ?? order.CreatedBy;

        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            var targetStatus = targetItem.Status?.Trim().ToLowerInvariant();
            if (targetStatus == "missing" || targetStatus == "thiếu" || targetStatus == "bị mất" || targetStatus == "lost")
            {
                if (targetInstrument is not null && !targetItem.InventoryTransactionId.HasValue)
                {
                    targetInstrument.Status = "Lost";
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
                        FromLocationId = targetItem.FromLocationId,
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
                if (targetInstrument is not null && !targetItem.InventoryTransactionId.HasValue)
                {
                    targetInstrument.Condition = "Used";
                    targetInstrument.Status = "Out-for-repair";
                    targetInstrument.LocationId = targetItem.FromLocationId;
                    var noteText = string.IsNullOrWhiteSpace(request.Dto.Reason)
                        ? "Hư hỏng khi kiểm xuất kho (Đã chuyển sang Used và đổi đàn khác)"
                        : $"Hư hỏng khi kiểm xuất kho: {request.Dto.Reason.Trim()} (Đã chuyển sang Used và đổi đàn khác)";
                    targetInstrument.Notes = string.IsNullOrWhiteSpace(targetInstrument.Notes)
                        ? noteText
                        : $"{targetInstrument.Notes}\n[{now:dd/MM/yyyy HH:mm}] {noteText}";
                    targetInstrument.UpdatedAt = now;
                    var tx = await _uow.InventoryTransactions.AddAsync(new PianoBeauty.Domain.Entities.InventoryTransaction
                    {
                        InstrumentId = targetInstrument.InstrumentId, TransactionType = "Adjustment",
                        FromLocationId = targetItem.FromLocationId, ToLocationId = targetItem.FromLocationId,
                        ReferenceType = "OutboundOrder", ReferenceId = order.OutboundOrderId,
                        PerformedBy = actor, TransactionDate = now, Notes = noteText
                    }, ct);
                    targetItem.InventoryTransactionId = tx.InventoryTransactionId;
                    await _uow.Instruments.UpdateAsync(targetInstrument, ct);
                }
            }

            targetItem.WasIssued = false;
            if (!string.IsNullOrWhiteSpace(request.Dto.Reason))
            {
                targetItem.Notes = request.Dto.Reason.Trim();
            }

            var repCondNorm = InventoryLifecycle.NormalizeCondition(replacementInstrument.Condition);
            var repStatusNorm = replacementInstrument.Status?.Trim().ToLowerInvariant() ?? "";
            var repIsUsedUnrepaired = repCondNorm == "Used" && repStatusNorm is not ("repaired" or "đã sửa chữa");

            long? repRepairOrderId = null;
            if (repIsUsedUnrepaired)
            {
                long techId = actor;
                var existingRepairOrder = order.Items.FirstOrDefault(i => i.RepairOrderId.HasValue);
                if (existingRepairOrder != null)
                {
                    var ro = await _uow.RepairOrders.GetByIdAsync(existingRepairOrder.RepairOrderId!.Value, ct);
                    if (ro != null && ro.TechnicianId > 0) techId = ro.TechnicianId;
                }
                else if (order.AssignedStaff?.Role?.RoleCode is ("REPAIR_TECHNICIAN" or "TECHNICIAN"))
                {
                    techId = order.AssignedTo ?? actor;
                }

                var repairOrder = new PianoBeauty.Domain.Entities.RepairOrder
                {
                    InstrumentId = replacementInstrument.InstrumentId,
                    TechnicianId = techId,
                    Status = "PENDING",
                    Notes = null,
                    CreatedAt = now,
                    UpdatedAt = now
                };
                await _uow.RepairOrders.AddAsync(repairOrder, ct);
                repRepairOrderId = repairOrder.RepairOrderId;
            }

            var newItem = new PianoBeauty.Domain.Entities.OutboundOrderItem
            {
                OutboundOrderId = order.OutboundOrderId,
                InstrumentId = replacementInstrument.InstrumentId,
                FromLocationId = replacementInstrument.LocationId!.Value,
                Status = null,
                SalePrice = replacementInstrument.SellingPrice,
                Notes = $"Đổi thay thế cho {targetInstrument?.InventoryNumber ?? $"#{targetItem.OutboundOrderItemId}"}",
                RepairOrderId = repRepairOrderId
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

            order.Status = "Assigned";
            order.Revision++;
            await _uow.OutboundOrders.UpdateAsync(order, ct);
            await _uow.SaveChangesAsync(ct);
        }, cancellationToken);

        var refreshed = await _uow.OutboundOrders.GetByIdAsync(order.OutboundOrderId, cancellationToken);
        var allDtos = (refreshed ?? order).Items.Select(item => new OutboundOrderItemDto
        {
            OutboundOrderItemId = item.OutboundOrderItemId,
            InstrumentId = item.InstrumentId,
            SalePrice = item.SalePrice,
            CostPrice = item.CostPrice,
            WasIssued = item.WasIssued,
            InventoryNumber = item.Instrument?.InventoryNumber ?? "",
            SerialNumber = item.Instrument?.SerialNumber,
            ModelName = item.Instrument?.Model?.ModelName,
            MakerName = item.Instrument?.Model?.Brand?.BrandName,
            Condition = item.Instrument?.Condition,
            InstrumentStatus = item.Instrument?.Status,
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
            SalesChannel = order.SalesChannel,
        IsLiquidation = order.IsLiquidation,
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
    private static readonly string[] Statuses = ["Draft", "PendingReview", "Assigned", "Picking", "Inspected", "Completed", "Cancelled"];
    public UpdateOutboundOrderCommandValidator()
    {
        RuleFor(x => x.Id).GreaterThan(0);
        RuleFor(x => x.Dto.OrderCode).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Dto.OutboundDate).NotEmpty();
        RuleFor(x => x.Dto.Status).Must(status => Statuses.Contains(status, StringComparer.OrdinalIgnoreCase));
        RuleFor(x => x.Dto.Remarks).MaximumLength(4000);
    }
}
