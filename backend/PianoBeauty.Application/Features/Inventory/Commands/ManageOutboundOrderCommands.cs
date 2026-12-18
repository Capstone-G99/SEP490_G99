using PianoBeauty.Domain.Entities;
using FluentValidation;
using PianoBeauty.Domain;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Inventory.Queries;
using System.Text.Json;

namespace PianoBeauty.Application.Features.Inventory.Commands;

public record UpdateOutboundOrderCommand(long Id, UpdateOutboundOrderDto Dto) : IRequest<Result<OutboundOrderSummaryDto>>;
public record SwapOutboundOrderItemCommand(long OrderId, SwapOutboundOrderItemDto Dto) : IRequest<Result<OutboundOrderDetailDto>>;
public record DeleteOutboundOrderCommand(long Id) : IRequest<Result<bool>>;
public record CancelMissingOutboundOrderCommand(long Id, string? Reason) : IRequest<Result<bool>>;
public record ConfirmOutboundRestockCommand(long Id) : IRequest<Result<bool>>;

public sealed class UpdateOutboundOrderCommandHandler : IRequestHandler<UpdateOutboundOrderCommand, Result<OutboundOrderSummaryDto>>
{
    internal static string UpsertWorkflowSection(string? workflowData, string section, string? content)
    {
        return OutboundOrderWorkflowSection.Write(workflowData, section, content);
    }
    private static bool HasAccessoryAddition(
        IEnumerable<OutboundAccessoryItemDto> current,
        IEnumerable<OutboundAccessoryItemDto> requested)
    {
        var currentQuantities = current
            .GroupBy(item => item.AccessoryId)
            .ToDictionary(group => group.Key, group => group.Sum(item => item.Quantity));
        return requested
            .GroupBy(item => item.AccessoryId)
            .Any(group => group.Sum(item => item.Quantity) > currentQuantities.GetValueOrDefault(group.Key));
    }
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService? _currentUser;
    private readonly IUserRepository? _users;
    private readonly IRepairDetailRepository? _repairDetails;
    private readonly IRepairPartRepository? _repairParts;
    public UpdateOutboundOrderCommandHandler(
        IUnitOfWork uow,
        ICurrentUserService? currentUser = null,
        IUserRepository? users = null,
        IRepairDetailRepository? repairDetails = null,
            IRepairPartRepository? repairParts = null)
    {
        _uow = uow;
        _currentUser = currentUser;
        _users = users;
        _repairDetails = repairDetails;
        _repairParts = repairParts;
    }

    public async Task<Result<OutboundOrderSummaryDto>> Handle(UpdateOutboundOrderCommand request, CancellationToken cancellationToken)
    {
        var order = await _uow.OutboundOrders.GetByIdAsync(request.Id, cancellationToken);
        if (order is null)
        {
            return Result<OutboundOrderSummaryDto>.Failure("Không tìm thấy đơn xuất kho", 404);
        }

        var code = request.Dto.OrderCode.Trim();
        if (await _uow.OutboundOrders.CodeExistsAsync(code, request.Id, cancellationToken))
        {
            return Result<OutboundOrderSummaryDto>.Failure("Mã phiếu xuất đã tồn tại", 409);
        }

        if (order.Status is "Dispatched" or "Completed" or "Failed" or "Cancelled"
            || (order.DispatchOrder is not null
                && !(order.Status == "Inspected" && order.DispatchOrder.Status == "PendingDispatch")
                && order.Status != "PendingDispatch"))
        {
            return Result<OutboundOrderSummaryDto>.Failure("Đơn đã kết thúc; không thể chỉnh sửa luồng kho", 409);
        }

        var oldStatus = order.Status;
        var newStatus = request.Dto.Status.Trim().ToLowerInvariant() switch
        {
            "draft" => "Draft",
            "pendingreview" => "PendingReview",
            "pending_review" => "PendingReview",
            "assigned" => "Assigned",
            "picking" => "Picking",
            "inspected" => "Inspected",
            "completed" => "Completed",
            "cancelled" => "Cancelled",
            _ => request.Dto.Status.Trim()
        };
        if (newStatus == "Cancelled" && string.IsNullOrWhiteSpace(System.Text.RegularExpressions.Regex.Replace(
            request.Dto.Notes ?? string.Empty,
                @"^Lý do hủy đơn:\s*",
                string.Empty,
            System.Text.RegularExpressions.RegexOptions.IgnoreCase)))
        {
            return Result<OutboundOrderSummaryDto>.Failure("Vui lòng nhập lý do hủy đơn xuất hàng", 400);
        }

        if (oldStatus == "PendingReview" && newStatus is "Picking" or "Inspected" or "Completed")
        {
            return Result<OutboundOrderSummaryDto>.Failure("Owner cần phân công phần hàng bổ sung trước khi nhân viên tiếp tục soạn hàng", 409);
        }

        // Older supplemental tasks only recorded the handover code in Notes.
        // Restore their association before assigning or reviewing the order so
        // a completed preparation is not replaced by another technician task.
        if (order.Items.Any(item => !item.RepairOrderId.HasValue))
        {
            var repairs = await _uow.RepairOrders.GetByInstrumentIdsAsync(
                order.Items.Select(item => item.InstrumentId).Distinct().ToList(), cancellationToken);
            foreach (var item in order.Items.Where(item => !item.RepairOrderId.HasValue
                && !item.ReplacedByItemId.HasValue
                && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true))
            {
                item.RepairOrderId = GetOutboundOrderByIdQueryHandler.FindLinkedRepairOrder(
                                order, item, repairs, null)?.RepairOrderId;
            }
        }

        // Requiring an assignee belongs to the Owner approval transition. An
        // existing waiting-picking order may still be unassigned while its Sale
        // creator corrects customer or product information.
        if (string.Equals(oldStatus, "PendingReview", StringComparison.OrdinalIgnoreCase)
            && string.Equals(newStatus, "Assigned", StringComparison.OrdinalIgnoreCase))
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
        var currentActor = _currentUser?.UserId is long currentUserId && _users is not null
            ? await _users.GetByIdAsync(currentUserId, cancellationToken) : null;
        var isWarehouseStaff = currentActor?.Role?.RoleCode?.Trim().ToUpperInvariant() is "WAREHOUSE_STAFF" or "STAFF";

        if (request.Dto.Items is not null && request.Dto.Items.Count > 0)
        {
            foreach (var itemDto in request.Dto.Items)
            {
                var item = order.Items.FirstOrDefault(i => i.OutboundOrderItemId == itemDto.OutboundOrderItemId);
                if (item is not null)
                {
                    var wasMissing = InventoryLifecycle.IsLostReport(item.Status);
                    var requestedInspection = itemDto.Status?.Trim().ToLowerInvariant();
                    if (isWarehouseStaff && requestedInspection == "pass" && item.RepairOrderId.HasValue)
                    {
                        var repair = await _uow.RepairOrders.GetByIdAsync(item.RepairOrderId.Value, cancellationToken);
                        if (!string.Equals(repair?.Status, "COMPLETED", StringComparison.OrdinalIgnoreCase))
                        {
                            return Result<OutboundOrderSummaryDto>.Failure("Chưa thể nhặt đàn vì KTV chưa hoàn tất sửa chữa.", 409);
                        }
                    }
                    if (requestedInspection == "pass"
                        && (!item.InventoryTransactionId.HasValue
                            || !string.Equals(item.Status, "pass", StringComparison.OrdinalIgnoreCase)
                            || !string.Equals(item.Instrument?.Status, "Reserved", StringComparison.OrdinalIgnoreCase)))
                    {
                        newlyPickedItems.Add(item);
                    }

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
                        {
                            return Result<OutboundOrderSummaryDto>.Failure("Báo cáo kiểm định đã được gửi hoặc đang xử lý; không thể cập nhật kết quả tại đơn xuất.", 409);
                        }

                        // Picking a completed repair confirms warehouse readiness;
                        // it does not revise the technician's report or its parts.
                        if (!canSyncCompletedRepair && _repairParts != null
                            && (await _repairParts.GetAllAsync(repairOrderId: item.RepairOrderId.Value, cancellationToken: cancellationToken)).Count > 0)
                        {
                            return Result<OutboundOrderSummaryDto>.Failure("Báo cáo kiểm định đã kèm linh kiện; không thể đổi trạng thái Đang kiểm định.", 409);
                        }
                    }
                    if (InventoryLifecycle.NormalizeCondition(item.Instrument?.Condition) == "Unrepairable"
                        && InventoryLifecycle.IsDamageReport(itemDto.Status))
                    {
                        return Result<OutboundOrderSummaryDto>.Failure("Nhạc cụ Chờ thanh lý chỉ được chọn Đạt hoặc Mất", 400);
                    }

                    if (oldStatus == "Inspected" && (!string.Equals(item.Status, itemDto.Status, StringComparison.OrdinalIgnoreCase)
                                            || !string.Equals(item.Notes?.Trim() ?? "", itemDto.Notes?.Trim() ?? "", StringComparison.Ordinal))
                                            && !canSyncCompletedRepair)
                    {
                        return Result<OutboundOrderSummaryDto>.Failure("Kết quả soạn hàng đã gửi; không thể thay đổi khi duyệt xuất", 409);
                    }

                    item.Status = itemDto.Status;
                    item.Notes = itemDto.Notes;
                    if (InventoryLifecycle.IsLostReport(itemDto.Status)
                        && (!wasMissing || !string.Equals(item.Instrument?.Status, "Lost", StringComparison.OrdinalIgnoreCase)))
                    {
                        newlyMissingItems.Add(item);
                    }
                }
            }
        }

        var instrumentsToAdd = new List<PianoBeauty.Domain.Entities.Instrument>();
        var itemsToRemove = new List<PianoBeauty.Domain.Entities.OutboundOrderItem>();

        if (request.Dto.InstrumentIds is not null)
        {
            var newIds = request.Dto.InstrumentIds.Distinct().ToList();
            var currentIds = order.Items
                .Where(x => !x.ReplacedByItemId.HasValue
                && x.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true)
                .Select(x => x.InstrumentId)
                    .ToList();

            // Keep reported missing or damaged rows as incident history when Sale edits the order.
            var idsToRemove = currentIds
                .Except(newIds)
                .Where(id => !order.Items.Any(item =>
                item.InstrumentId == id && (InventoryLifecycle.IsLostReport(item.Status) || InventoryLifecycle.IsDamageReport(item.Status))))
                    .ToList();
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
                if (instrument is null)
                {
                    return Result<OutboundOrderSummaryDto>.Failure($"Không tìm thấy nhạc cụ ID {id}", 404);
                }

                if (!InventoryLifecycle.CanIssue(instrument))
                {
                    return Result<OutboundOrderSummaryDto>.Failure($"Nhạc cụ '{instrument.InventoryNumber}' không sẵn sàng để xuất kho", 409);
                }

                instrumentsToAdd.Add(instrument);
            }
        }

        if (newStatus is "Inspected" or "Completed" && order.Items.Any(i => !i.ReplacedByItemId.HasValue
            && i.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true
            && InventoryLifecycle.NormalizeCondition(i.Instrument?.Condition) == "Unrepairable"
            && InventoryLifecycle.IsDamageReport(i.Status)))
        {
            return Result<OutboundOrderSummaryDto>.Failure("Nhạc cụ Chờ thanh lý chỉ được chọn Đạt hoặc Mất", 400);
        }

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
                if (HasFinalInspection(item.Status))
                {
                    continue;
                }

                if (item.RepairOrderId.HasValue)
                {
                    var repair = await _uow.RepairOrders.GetByIdAsync(item.RepairOrderId.Value, cancellationToken);
                    if (string.Equals(repair?.Status, "UNREPAIRABLE", StringComparison.OrdinalIgnoreCase))
                    {
                        // The technician's final conclusion is not a warehouse pick.
                        item.Status = "unrepairable";
                        continue;
                    }
                }
                // RepairOrder COMPLETED chỉ có nghĩa đàn đã sẵn sàng để kho
                // nhặt. Không được coi đó là kết quả soạn hàng; từng dòng vẫn
                // phải được Warehouse Staff xác nhận pass/Đã nhặt.
                allInstrumentResultsCompleted = false;
                break;
            }

            var accessoryItems = GetOutboundOrderByIdQueryHandler.ReadAccessories(order.WorkflowData);
            var reportedAccessoryIds = (request.Dto.AccessoryItems ?? [])
                .Where(i => i.Status?.Trim().ToLowerInvariant() is "pass" or "missing")
                .Select(i => i.OrderHandoverItemId)
                .ToHashSet();
            // OrderHandovers was retired. The legacy request field now carries
            // AccessoryId while the accessory plan lives in OutboundOrder.WorkflowData.
            var allAccessoryResultsCompleted = accessoryItems.All(i => reportedAccessoryIds.Contains(i.AccessoryId));

            // Lưu phần kết quả vừa gửi nhưng chỉ kết thúc soạn hàng khi toàn bộ
            // đàn (bao gồm phần KTV) và phụ kiện đều đã có kết quả cuối cùng.
            if (!allInstrumentResultsCompleted || !allAccessoryResultsCompleted)
            {
                newStatus = "Picking";
            }
        }
        if (newStatus == "Completed")
        {
            if (oldStatus != "Inspected")
            {
                return Result<OutboundOrderSummaryDto>.Failure("Đơn chưa được soạn và báo cáo kiểm xuất", 409);
            }

            var activeItems = order.Items
                .Where(i => !i.ReplacedByItemId.HasValue && !itemsToRemove.Contains(i)
                            && i.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true)
                                .ToList();
            if (activeItems.Any(i => !string.Equals(i.Status, "pass", StringComparison.OrdinalIgnoreCase)
                && !string.Equals(i.Status, "unrepairable", StringComparison.OrdinalIgnoreCase)
                && !InventoryLifecycle.IsLostReport(i.Status) && !InventoryLifecycle.IsDamageReport(i.Status)))
            {
                return Result<OutboundOrderSummaryDto>.Failure("Cần báo cáo kết quả soạn cho tất cả sản phẩm", 409);
            }

            var exportable = activeItems
                .Where(i => string.Equals(i.Status, "pass", StringComparison.OrdinalIgnoreCase))
                .ToList();
            if (exportable.Count == 0)
            {
                return Result<OutboundOrderSummaryDto>.Failure("Cần ít nhất 1 sản phẩm Đủ trong kết quả soạn hàng mới được duyệt xuất", 409);
            }

            if (instrumentsToAdd.Count > 0)
            {
                return Result<OutboundOrderSummaryDto>.Failure("Sản phẩm thay thế phải được soạn lại trước khi duyệt xuất", 409);
            }

            foreach (var item in exportable)
            {
                var instrument = item.Instrument ?? await _uow.Instruments.GetByIdAsync(item.InstrumentId);
                if (instrument?.Status is not ("Reserved" or "Available" or "Repaired" or "Under-repair" or "Out-for-repair"))
                {
                    return Result<OutboundOrderSummaryDto>.Failure("Sản phẩm không còn được giữ cho đơn xuất", 409);
                }
            }
        }
        if (itemsToRemove.Any(i => InventoryLifecycle.IsLostReport(i.Status) || InventoryLifecycle.IsDamageReport(i.Status)))
        {
            return Result<OutboundOrderSummaryDto>.Failure("Dùng thao tác Đổi sản phẩm để giữ báo cáo và lịch sử đàn mất/hỏng", 409);
        }

        var previousAccessories = GetOutboundOrderByIdQueryHandler
            .ReadAccessories(order.WorkflowData)
            .ToList();
        var pendingRemovedAccessories = new List<OutboundAccessoryItemDto>();
        var accessoriesToSave = request.Dto.Accessories;
        if (request.Dto.InstrumentIds is not null)
        {
            var selectedInstrumentIds = request.Dto.InstrumentIds.ToHashSet();
            var removedInstrumentIds = order.Items
                .Where(item => !selectedInstrumentIds.Contains(item.InstrumentId)
                    && !InventoryLifecycle.IsLostReport(item.Status) && !InventoryLifecycle.IsDamageReport(item.Status))
                .Select(item => item.InstrumentId)
                    .ToHashSet();
            foreach (var accessory in previousAccessories.Where(item => item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true))
            {
                var attachment = System.Text.RegularExpressions.Regex.Match(
                    accessory.Notes ?? "",
                    @"\[ATTACHED_TO_INSTRUMENT:(\d+)\]",
                    System.Text.RegularExpressions.RegexOptions.IgnoreCase);
                var inspection = System.Text.RegularExpressions.Regex.Match(
                    accessory.Notes ?? "",
                    @"\[OUTBOUND_PICKING:status=(pass|missing);available=(\d+)\]",
                    System.Text.RegularExpressions.RegexOptions.IgnoreCase);
                if (!attachment.Success || !long.TryParse(attachment.Groups[1].Value, out var instrumentId)
                    || !removedInstrumentIds.Contains(instrumentId) || !inspection.Success
                    || !int.TryParse(inspection.Groups[2].Value, out var available))
                {
                    continue;
                }

                var pickedQuantity = Math.Clamp(available, 0, accessory.Quantity);
                if (pickedQuantity == 0)
                {
                    continue;
                }

                pendingRemovedAccessories.Add(new OutboundAccessoryItemDto
                {
                    AccessoryId = accessory.AccessoryId,
                    Quantity = pickedQuantity,
                    SalePrice = accessory.SalePrice,
                    Notes = $"{accessory.Notes}\n[REMOVED_FROM_HANDOVER]\n[RESTOCK_PENDING]"
                });
            }
            if (accessoriesToSave is not null || itemsToRemove.Count > 0)
            {
                accessoriesToSave = (accessoriesToSave ?? GetOutboundOrderByIdQueryHandler
                    .ReadAccessories(order.WorkflowData)
                    .ToList())
                            .Where(item =>
                            {
                                var attachment = System.Text.RegularExpressions.Regex.Match(
                                    item.Notes ?? "",
                                    @"\[ATTACHED_TO_INSTRUMENT:(\d+)\]",
                                        System.Text.RegularExpressions.RegexOptions.IgnoreCase);
                                return !attachment.Success || !long.TryParse(attachment.Groups[1].Value, out var instrumentId)
                                    || !removedInstrumentIds.Contains(instrumentId);
                            })
                                .ToList();
            }
        }
        var accessoryChanges = new List<(Accessory Accessory, int StockChange)>();
        if (accessoriesToSave is not null)
        {
            if (accessoriesToSave.Any(item => item.AccessoryId <= 0 || item.Quantity <= 0))
            {
                return Result<OutboundOrderSummaryDto>.Failure("Số lượng phụ kiện không hợp lệ", 400);
            }

            var previous = previousAccessories
                .Where(item => item.Notes?.Contains("[RESTOCKED]", StringComparison.Ordinal) != true
                    && item.Notes?.Contains("[RESTOCK_PENDING]", StringComparison.Ordinal) != true)
                .GroupBy(item => item.AccessoryId)
                    .ToDictionary(group => group.Key, group => group.Sum(item =>
                {
                    var missing = System.Text.RegularExpressions.Regex.Match(
                        item.Notes ?? "",
                        @"^\[OUTBOUND_PICKING:status=missing;available=(\d+)\]",
                            System.Text.RegularExpressions.RegexOptions.IgnoreCase);
                    return missing.Success && int.TryParse(missing.Groups[1].Value, out var available)
                        ? Math.Clamp(available, 0, item.Quantity) : item.Quantity;
                }));
            var requested = accessoriesToSave
                .GroupBy(item => item.AccessoryId)
                .ToDictionary(group => group.Key, group => group.Sum(item => item.Quantity));
            var pending = pendingRemovedAccessories
                .GroupBy(item => item.AccessoryId)
                .ToDictionary(group => group.Key, group => group.Sum(item => item.Quantity));
            foreach (var id in previous.Keys.Union(requested.Keys))
            {
                var delta = previous.GetValueOrDefault(id) - requested.GetValueOrDefault(id) - pending.GetValueOrDefault(id);
                if (delta == 0)
                {
                    continue;
                }

                var accessory = await _uow.Accessories.GetByIdAsync(id, cancellationToken);
                if (accessory is null)
                {
                    return Result<OutboundOrderSummaryDto>.Failure($"Không tìm thấy phụ kiện ID {id}", 404);
                }

                if ((long)accessory.StockQuantity + delta < 0 || (long)accessory.StockQuantity + delta > int.MaxValue)
                {
                    return Result<OutboundOrderSummaryDto>.Failure($"Số lượng tồn kho phụ kiện '{accessory.AccessoryName}' không hợp lệ", 409);
                }

                accessoryChanges.Add((accessory, delta));
            }
        }
        var accessoriesAdded = accessoriesToSave is not null
            && HasAccessoryAddition(previousAccessories.Where(item => item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true), accessoriesToSave);
        var accessoryQuantitiesChanged = accessoriesToSave is not null &&
            (HasAccessoryAddition(previousAccessories.Where(item => item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true), accessoriesToSave)
            || HasAccessoryAddition(accessoriesToSave, previousAccessories.Where(item => item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true)));
        var saleChangedProducts = currentActor?.Role?.RoleCode?.Trim().ToUpperInvariant() is "SALE_STAFF" or "SALE"
            && newStatus != "Cancelled" && (itemsToRemove.Count > 0 || instrumentsToAdd.Count > 0 || accessoryQuantitiesChanged);
        if (accessoriesToSave is not null)
        {
            accessoriesToSave.AddRange(previousAccessories.Where(item => item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) == true));
        }

        accessoriesToSave?.AddRange(pendingRemovedAccessories);
        var keepPendingDispatch = oldStatus == "PendingDispatch";
        var returnPickingToWaiting = (oldStatus is "Picking" or "Inspected" or "Assigned")
            && order.AssignedTo.HasValue && (instrumentsToAdd.Count > 0 || accessoriesAdded);
        var requiresReassignment = !keepPendingDispatch && !returnPickingToWaiting
            && (instrumentsToAdd.Count > 0 || accessoriesAdded);
        if (keepPendingDispatch)
        {
            newStatus = "PendingDispatch";
        }
        else if (returnPickingToWaiting)
        {
            // Warehouse must pick the newly added piano, but the existing
            // assignment remains valid. Removing a piano alone keeps Picking.
            newStatus = "Assigned";
        }
        else if (requiresReassignment)
        {
            newStatus = "PendingReview";
            order.AssignedTo = null;
            order.AssignedStaff = null;
        }
        order.OrderCode = code;
        var outboundDate = request.Dto.OutboundDate ?? order.OutboundDate;
        if (request.Dto.HasExpectedDeliveryDate)
        {
            OutboundDeliverySchedule.Write(order, request.Dto.ExpectedDeliveryDate);
        }
        else if (outboundDate != order.OutboundDate)
        {
            OutboundDeliverySchedule.Write(order, OutboundDeliverySchedule.Read(order));
        }

        order.OutboundDate = outboundDate;
        order.Status = newStatus;
        OutboundOrderPaymentDetailsMapping.Apply(order, request.Dto.PaymentDetails);
        if (request.Dto.CustomerName != null || request.Dto.CustomerPhone != null
            || request.Dto.DeliveryAddress != null || request.Dto.DeliveryInfo != null)
        {
            var delivery = request.Dto.DeliveryInfo ?? OrderHandoverDeliveryInfo.Read(order.WorkflowData) ?? new();
            if (request.Dto.DeliveryInfo is null && request.Dto.DeliveryAddress != null
                && delivery.RecipientAddress?.Trim() != request.Dto.DeliveryAddress.Trim())
            {
                OrderHandoverDeliveryInfo.ClearLocation(delivery);
            }

            if (request.Dto.CustomerName != null)
            {
                delivery.RecipientName = request.Dto.CustomerName.Trim();
            }

            if (request.Dto.CustomerPhone != null)
            {
                delivery.RecipientPhone = request.Dto.CustomerPhone.Trim();
            }

            if (request.Dto.DeliveryAddress != null)
            {
                delivery.RecipientAddress = request.Dto.DeliveryAddress.Trim();
            }

            order.WorkflowData = OrderHandoverDeliveryInfo.Write(order.WorkflowData, delivery);
        }
        if (request.Dto.Notes != null)
        {
            order.WorkflowData = UpsertWorkflowSection(order.WorkflowData, "SALE_NOTES", request.Dto.Notes.Trim());
        }

        if (accessoriesToSave != null)
        {
            order.WorkflowData = UpsertWorkflowSection(
                order.WorkflowData,
                "ACCESSORY_ITEMS",
                        JsonSerializer.Serialize(accessoriesToSave, new JsonSerializerOptions(JsonSerializerDefaults.Web)));
        }

        if (saleChangedProducts)
        {
            order.WorkflowData = UpsertWorkflowSection(order.WorkflowData, "SALE_PRODUCTS_UPDATED_AT", now.ToString("O"));
        }

        order.Revision++;

        if (!requiresReassignment && request.Dto.AssignedTo.HasValue && request.Dto.AssignedTo.Value > 0 && _users != null)
        {
            var targetStaff = await _users.GetByIdAsync(request.Dto.AssignedTo.Value, cancellationToken);
            if (targetStaff is null || !targetStaff.IsActive)
            {
                return Result<OutboundOrderSummaryDto>.Failure("Nhân viên được phân công không hợp lệ", 400);
            }

            if (targetStaff.Role.RoleCode is not ("WAREHOUSE_STAFF" or "STAFF" or "REPAIR_TECHNICIAN" or "TECHNICIAN"))
            {
                return Result<OutboundOrderSummaryDto>.Failure("Nhân viên phụ trách đơn xuất phải là Nhân viên kho hoặc Kỹ thuật viên", 400);
            }

            order.AssignedTo = targetStaff.UserId;
            order.AssignedStaff = targetStaff;
        }

        User? targetTechnician = null;
        if (request.Dto.TechnicianId.HasValue && request.Dto.TechnicianId.Value > 0 && _users != null)
        {
            targetTechnician = await _users.GetByIdAsync(request.Dto.TechnicianId.Value, cancellationToken);
            if (targetTechnician is null || !targetTechnician.IsActive || targetTechnician.Role.RoleCode is not ("REPAIR_TECHNICIAN" or "TECHNICIAN"))
            {
                return Result<OutboundOrderSummaryDto>.Failure("Kỹ thuật viên sửa chữa được chỉ định không hợp lệ", 400);
            }
        }

        // A Sale edit may replace an instrument without sending TechnicianId again.
        // Keep the inspection with the technician already responsible for this
        // outbound order; never assign the newly-created repair task to the Sale actor.
        long? inspectionTechnicianId = targetTechnician?.UserId;
        if (!inspectionTechnicianId.HasValue)
        {
            var technicianSourceItems = itemsToRemove
                .Concat(order.Items.Where(item => !itemsToRemove.Contains(item)))
                .Where(item => item.RepairOrderId.HasValue)
                .ToList();
            foreach (var sourceItem in technicianSourceItems)
            {
                var sourceRepair = await _uow.RepairOrders.GetByIdAsync(sourceItem.RepairOrderId!.Value, cancellationToken);
                if (sourceRepair?.TechnicianId is not > 0)
                {
                    continue;
                }

                var sourceTechnician = _users == null
                                    ? null
                                    : await _users.GetByIdAsync(sourceRepair.TechnicianId, cancellationToken);
                if (_users != null && sourceTechnician?.Role?.RoleCode is not ("REPAIR_TECHNICIAN" or "TECHNICIAN"))
                {
                    continue;
                }

                inspectionTechnicianId = sourceRepair.TechnicianId;
                break;
            }
        }
        if (!inspectionTechnicianId.HasValue
            && order.AssignedStaff?.Role?.RoleCode is ("REPAIR_TECHNICIAN" or "TECHNICIAN"))
        {
            inspectionTechnicianId = order.AssignedTo;
        }

        var addedInstrumentNeedsInspection = instrumentsToAdd.Any(instrument =>
            InventoryLifecycle.NormalizeCondition(instrument.Condition) is "Used" or "Repaired");
        if (addedInstrumentNeedsInspection && !inspectionTechnicianId.HasValue)
        {
            return Result<OutboundOrderSummaryDto>.Failure("Cần chỉ định kỹ thuật viên kiểm định cho đàn thay thế", 409);
        }

        if (string.Equals(newStatus, "Picking", StringComparison.OrdinalIgnoreCase) && _currentUser?.UserId != null && _users != null)
        {
            if (currentActor?.Role?.RoleCode is ("WAREHOUSE_STAFF" or "STAFF"))
            {
                order.AssignedTo = currentActor.UserId;
                order.AssignedStaff = currentActor;
            }
        }
        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            foreach (var (accessory, stockChange) in accessoryChanges)
            {
                accessory.StockQuantity = checked(accessory.StockQuantity + stockChange);
                accessory.UpdatedAt = now;
                await _uow.Accessories.UpdateAsync(accessory, ct);
            }
            foreach (var missingItem in newlyMissingItems)
            {
                var instrument = missingItem.Instrument ?? await _uow.Instruments.GetByIdAsync(missingItem.InstrumentId);
                if (instrument is null)
                {
                    continue;
                }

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
                if (instrument is null)
                {
                    continue;
                }

                var currentLocationId = instrument.LocationId ?? pickedItem.FromLocationId;
                pickedItem.FromLocationId = currentLocationId;
                var pickingWorkspace = await _uow.WarehouseLocations.GetOrCreatePickingWorkspaceAsync(ct);
                instrument.Location = pickingWorkspace;
                instrument.LocationId = pickingWorkspace.LocationId;
                instrument.Status = "Reserved";
                instrument.UpdatedAt = now;
                var transaction = await _uow.InventoryTransactions.AddAsync(new InventoryTransaction
                {
                    InstrumentId = instrument.InstrumentId,
                    TransactionType = "PickingCompleted",
                    FromLocationId = currentLocationId,
                    ToLocationId = pickingWorkspace.LocationId,
                    ReferenceType = "OutboundOrder",
                    ReferenceId = order.OutboundOrderId,
                    PerformedBy = actor,
                    TransactionDate = now,
                    Notes = $"Warehouse Staff đã nhặt hàng và báo Đạt cho phiếu {order.OrderCode}; sản phẩm chuyển sang Chờ xuất."
                }, ct);
                pickedItem.InventoryTransactionId = transaction.InventoryTransactionId;
                await _uow.Instruments.UpdateAsync(instrument, ct);
            }
            if (request.Dto.AccessoryItems is { Count: > 0 })
            {
                var accessoryPlan = GetOutboundOrderByIdQueryHandler
                    .ReadAccessories(order.WorkflowData)
                    .ToList();
                var updatedAccessoryItems = new HashSet<OutboundAccessoryItemDto>();
                foreach (var accessoryDto in request.Dto.AccessoryItems)
                {
                    var accessoryItem = accessoryPlan.FirstOrDefault(item =>
                        !updatedAccessoryItems.Contains(item)
                        && item.AccessoryId == accessoryDto.OrderHandoverItemId);
                    if (accessoryItem == null)
                    {
                        continue;
                    }

                    updatedAccessoryItems.Add(accessoryItem);

                    var status = accessoryDto.Status?.Trim().ToLowerInvariant();
                    if (status is not ("pass" or "missing"))
                    {
                        continue;
                    }

                    if (status == "missing" && (!accessoryDto.AvailableQuantity.HasValue
                                            || accessoryDto.AvailableQuantity.Value < 0
                                            || accessoryDto.AvailableQuantity.Value >= accessoryItem.Quantity))
                    {
                        throw new InvalidOperationException("Số lượng phụ kiện đang có không hợp lệ.");
                    }

                    var available = status == "pass" ? accessoryItem.Quantity : accessoryDto.AvailableQuantity!.Value;
                    var marker = $"[OUTBOUND_PICKING:status={status};available={available}]";
                    var attachment = System.Text.RegularExpressions.Regex.Match(
                        accessoryItem.Notes ?? string.Empty,
                        @"\[ATTACHED_TO_INSTRUMENT:\d+\]",
                            System.Text.RegularExpressions.RegexOptions.IgnoreCase);
                    accessoryItem.Notes = string.Join("\n", new[]
                    {
                        marker,
                        attachment.Success ? attachment.Value : null,
                        string.IsNullOrWhiteSpace(accessoryDto.Notes) ? null : accessoryDto.Notes.Trim()
                    }.Where(value => !string.IsNullOrWhiteSpace(value)));
                }
                order.WorkflowData = UpdateOutboundOrderCommandHandler.UpsertWorkflowSection(
                    order.WorkflowData,
                    "ACCESSORY_ITEMS",
                    JsonSerializer.Serialize(accessoryPlan, new JsonSerializerOptions(JsonSerializerDefaults.Web)));
            }

            if (_repairDetails != null && request.Dto.Items is not null)
            {
                foreach (var itemDto in request.Dto.Items.Where(x => x.Status?.Trim().ToLowerInvariant() is "pass" or "unrepairable"))
                {
                    var item = order.Items.FirstOrDefault(i => i.OutboundOrderItemId == itemDto.OutboundOrderItemId);
                    if (item?.RepairOrderId.HasValue != true)
                    {
                        continue;
                    }

                    var repairOrder = await _uow.RepairOrders.GetByIdAsync(item!.RepairOrderId!.Value, ct);
                    var canReviseOutboundReview = repairOrder?.Status == "PENDING_REVIEW"
                        && repairOrder.Notes?.Contains("Báo cáo kiểm định chuẩn bị xuất kho", StringComparison.Ordinal) == true;
                    if (repairOrder == null || (repairOrder.Status is not ("PENDING" or "INSPECTING") && !canReviseOutboundReview))
                    {
                        continue;
                    }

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
                            await RepairCancellation.ApplyAsync(
                                repair,
                                $"Sản phẩm đã bị bỏ khỏi phiếu xuất {order.OrderCode}.",
                                    _repairParts,
                                    ct);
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
                            TechnicianId = inspectionTechnicianId!.Value,
                            Status = "PENDING",
                            Notes = $"Kiểm định chuẩn bị xuất kho cho đơn {order.OrderCode}.",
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
                    else
                    {
                        order.Items.Add(new PianoBeauty.Domain.Entities.OutboundOrderItem
                        {
                            InstrumentId = instrument.InstrumentId,
                            FromLocationId = instrument.LocationId!.Value,
                            SalePrice = instrument.SellingPrice,
                            RepairOrderId = repairOrderId
                        });
                    }

                    instrument.Status = "Reserved";
                    instrument.UpdatedAt = now;
                    await _uow.Instruments.UpdateAsync(instrument, ct);
                }
            }

            // Assignment normally creates the outbound inspection task. Re-run
            // the same idempotent upsert when entering Picking with an explicit
            // technician so a missed/legacy task cannot disappear from the
            // technician's work list.
            if (string.Equals(newStatus, "Assigned", StringComparison.OrdinalIgnoreCase)
                || (string.Equals(newStatus, "Picking", StringComparison.OrdinalIgnoreCase) && targetTechnician != null))
            {
                foreach (var item in order.Items.Where(i => !i.ReplacedByItemId.HasValue && !itemsToRemove.Contains(i)
                    && !instrumentsToAdd.Any(instrument => instrument.InstrumentId == i.InstrumentId)
                    && i.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true))
                {
                    if (string.Equals(item.Status, "pass", StringComparison.OrdinalIgnoreCase)
                        || item.WasIssued || item.InventoryTransactionId.HasValue)
                    {
                        continue;
                    }

                    var inst = item.Instrument ?? await _uow.Instruments.GetByIdAsync(item.InstrumentId);
                    if (inst == null)
                    {
                        continue;
                    }

                    var condNorm = InventoryLifecycle.NormalizeCondition(inst.Condition);
                    var requiresInspection = condNorm is "Used" or "Repaired";
                    if (!requiresInspection)
                    {
                        continue;
                    }

                    PianoBeauty.Domain.Entities.RepairOrder? existingRo = null;
                    if (item.RepairOrderId.HasValue)
                    {
                        existingRo = await _uow.RepairOrders.GetByIdAsync(item.RepairOrderId.Value, ct);
                    }

                    if (existingRo != null && string.Equals(existingRo.Status, "COMPLETED", StringComparison.OrdinalIgnoreCase))
                    {
                        continue;
                    }

                    // A previous receiving/repair task for the same instrument must not be
                    // reused as the inspection task of this outbound order once it is closed.
                    if (existingRo == null
                        || PianoBeauty.Domain.Entities.RepairOrder.ClosedStatuses.Contains(existingRo.Status)
                        || existingRo.IsUnassigned())
                    {
                        long techId = inspectionTechnicianId
                            ?? throw new InvalidOperationException("No inspection technician is available for the outbound order.");

                        var repairOrder = new PianoBeauty.Domain.Entities.RepairOrder
                        {
                            InstrumentId = inst.InstrumentId,
                            TechnicianId = techId,
                            Status = "PENDING",
                            Notes = $"Kiểm định chuẩn bị xuất kho cho đơn {order.OrderCode}.",
                            CreatedAt = now,
                            UpdatedAt = now
                        };
                        await _uow.RepairOrders.AddAsync(repairOrder, ct);
                        item.RepairOrderId = repairOrder.RepairOrderId;
                    }
                    else if (targetTechnician != null && existingRo.TechnicianId != targetTechnician.UserId)
                    {
                        existingRo.TechnicianId = targetTechnician.UserId;
                        existingRo.UpdatedAt = now;
                        await _uow.RepairOrders.UpdateAsync(existingRo, ct);
                    }
                }

                // OrderHandovers/OrderHandoverItems were retired. Assignment state is now
                // persisted exclusively on OutboundOrder and OutboundOrderItem.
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
                        if (repairOrder == null)
                        {
                            continue;
                        }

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
                        || item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) == true)
                    {
                        continue;
                    }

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
                                InstrumentId = instrument.InstrumentId,
                                TransactionType = "Adjustment",
                                FromLocationId = item.FromLocationId,
                                ToLocationId = item.FromLocationId,
                                ReferenceType = "OutboundOrder",
                                ReferenceId = order.OutboundOrderId,
                                PerformedBy = actor,
                                TransactionDate = now,
                                Notes = item.Notes ?? "Trầy xước khi soạn hàng; chờ sửa chữa"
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
                                Notes = order.WorkflowData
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
                var accessoryPlan = GetOutboundOrderByIdQueryHandler
                    .ReadAccessories(order.WorkflowData)
                    .ToList();
                foreach (var accessoryItem in accessoryPlan.Where(item =>
                    item.Notes?.Contains("[RESTOCKED]", StringComparison.Ordinal) != true
                    && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true))
                {
                    var missing = System.Text.RegularExpressions.Regex.Match(
                        accessoryItem.Notes ?? string.Empty,
                        @"^\[OUTBOUND_PICKING:status=missing;available=(\d+)\]",
                            System.Text.RegularExpressions.RegexOptions.IgnoreCase);
                    var quantity = missing.Success && int.TryParse(missing.Groups[1].Value, out var available)
                        ? Math.Clamp(available, 0, accessoryItem.Quantity) : accessoryItem.Quantity;
                    if (quantity > 0)
                    {
                        var accessory = await _uow.Accessories.GetByIdAsync(accessoryItem.AccessoryId, ct)
                            ?? throw new BusinessRuleException($"Không tìm thấy phụ kiện ID {accessoryItem.AccessoryId} để hoàn kho.");
                        accessory.StockQuantity = checked(accessory.StockQuantity + quantity);
                        accessory.UpdatedAt = now;
                        await _uow.Accessories.UpdateAsync(accessory, ct);
                    }
                    accessoryItem.Notes = (accessoryItem.Notes ?? string.Empty)
                        .Replace("[RESTOCK_PENDING]", "", StringComparison.Ordinal).Trim();
                    accessoryItem.Notes = $"{accessoryItem.Notes}\n[RESTOCKED]".Trim();
                }
                if (accessoryPlan.Count > 0)
                {
                    order.WorkflowData = UpsertWorkflowSection(
                        order.WorkflowData,
                        "ACCESSORY_ITEMS",
                                        JsonSerializer.Serialize(accessoryPlan, new JsonSerializerOptions(JsonSerializerDefaults.Web)));
                }

                foreach (var item in order.Items)
                {
                    if (item.ReplacedByItemId.HasValue)
                    {
                        continue;
                    }

                    if (item.RepairOrderId.HasValue)
                    {
                        var repairOrder = await _uow.RepairOrders.GetByIdAsync(item.RepairOrderId.Value, ct);
                        if (repairOrder != null)
                        {
                            await RepairCancellation.ApplyAsync(
                                repairOrder,
                                $"Phiếu xuất {order.OrderCode} đã hủy.",
                                    _repairParts,
                                    ct);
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

                // OrderHandovers/OrderHandoverItems were removed. Cancellation
                // is persisted exclusively on OutboundOrder and its items.
            }

            if (newStatus == "Completed")
            {
                // Sale has only closed the inspected handover. Create a pending
                // dispatch record; delivery starts later from Dispatch Management.
                order.Status = "PendingDispatch";
                order.DispatchOrder ??= new PianoBeauty.Domain.Entities.DispatchOrder
                {
                    OutboundOrder = order,
                    OutboundOrderId = order.OutboundOrderId,
                    CreatedAt = now,
                    UpdatedAt = now
                };
                order.DispatchOrder.Status = "PendingDispatch";
                order.DispatchOrder.DispatchedAt = null;
                order.DispatchOrder.UpdatedAt = now;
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
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    public async Task<Result<bool>> Handle(
        ConfirmOutboundRestockCommand request,
        CancellationToken cancellationToken)
    {
        var order = await _uow.OutboundOrders.GetByIdAsync(request.Id, cancellationToken);
        if (order is null)
        {
            return Result<bool>.Failure("Không tìm thấy đơn xuất kho", 404);
        }
        // Accept legacy cancelled rows that were persisted as "pass" before the
        // cancellation flow introduced restock_pending.  This makes existing
        // cancelled orders actionable without rewriting history in the database.
        bool WasReportedMissing(OutboundOrderItem item)
        {
            if (InventoryLifecycle.IsLostReport(item.Status))
            {
                return true;
            }

            var code = item.Instrument?.SerialNumber ?? item.Instrument?.InventoryNumber;
            return !string.IsNullOrWhiteSpace(code)
                && (order.WorkflowData?.Contains($"[{code}: Còn thiếu", StringComparison.OrdinalIgnoreCase) == true
                    || order.WorkflowData?.Contains($"[{code}: Bị mất", StringComparison.OrdinalIgnoreCase) == true);
        }
        var pendingItems = order.Items
            .Where(item => !WasReportedMissing(item) && (
            string.Equals(item.Status, "restock_pending", StringComparison.OrdinalIgnoreCase)
            || (string.Equals(order.Status, "Cancelled", StringComparison.OrdinalIgnoreCase)
                && string.Equals(item.Status, "pass", StringComparison.OrdinalIgnoreCase))))
                    .ToList();
        var accessoryPlan = GetOutboundOrderByIdQueryHandler
            .ReadAccessories(order.WorkflowData)
            .ToList();
        var pendingAccessoryItems = accessoryPlan
            .Where(item => item.Notes?.Contains("[RESTOCK_PENDING]", StringComparison.Ordinal) == true)
            .ToList();
        if (pendingItems.Count == 0 && pendingAccessoryItems.Count == 0)
        {
            return Result<bool>.Failure("Không có sản phẩm chờ xếp lại kho", 409);
        }

        var actor = _currentUser.UserId ?? order.CreatedBy;
        var now = DateTime.UtcNow;
        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            foreach (var item in pendingItems)
            {
                var instrument = item.Instrument ?? await _uow.Instruments.GetByIdAsync(item.InstrumentId);
                if (instrument is null)
                {
                    continue;
                }
                // FromLocationId is the position captured when the outbound item was
                // created.  It is the source of truth for a cancelled pick: the
                // instrument may currently have no location (or a temporary staging
                // location), but it must be returned to its original shelf/bin.
                var currentLocationId = instrument.LocationId;
                var returnLocationId = item.FromLocationId;
                var returnLocation = await _uow.WarehouseLocations.GetByIdForUpdateAsync(returnLocationId, ct);
                var occupied = await _uow.Instruments.GetOccupiedLocationIdsAsync([returnLocationId], instrument.InstrumentId, ct);
                if (returnLocation?.IsActive != true || returnLocation.LocationType != "INSTRUMENT" || occupied?.Contains(returnLocationId) == true)
                {
                    throw new BusinessRuleException("Không thể xếp lại vì ô giữ chỗ đã ngừng hoạt động hoặc đang được dùng cho đàn khác.");
                }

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
                var accessory = await _uow.Accessories.GetByIdAsync(accessoryItem.AccessoryId, ct);
                if (accessory is null)
                {
                    throw new InvalidOperationException($"Không tìm thấy phụ kiện ID {accessoryItem.AccessoryId} để hoàn kho.");
                }

                accessory.StockQuantity = checked(accessory.StockQuantity + accessoryItem.Quantity);
                accessory.UpdatedAt = now;
                accessoryItem.Notes = accessoryItem.Notes!
                    .Replace("[RESTOCK_PENDING]", "[RESTOCKED]", StringComparison.Ordinal)
                    + "\nWarehouse Staff đã xác nhận hoàn lại phụ kiện vào kho.";
                await _uow.Accessories.UpdateAsync(accessory, ct);
            }
            if (pendingAccessoryItems.Count > 0)
            {
                order.WorkflowData = UpdateOutboundOrderCommandHandler.UpsertWorkflowSection(
                    order.WorkflowData,
                    "ACCESSORY_ITEMS",
                    JsonSerializer.Serialize(accessoryPlan, new JsonSerializerOptions(JsonSerializerDefaults.Web)));
            }
            await _uow.OutboundOrders.UpdateAsync(order, ct);
            await _uow.SaveChangesAsync(ct);
        }, cancellationToken);
        return Result<bool>.Success(true);
    }
}

public sealed class CancelMissingOutboundOrderCommandHandler : IRequestHandler<CancelMissingOutboundOrderCommand, Result<bool>>
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _actor;
    public CancelMissingOutboundOrderCommandHandler(IUnitOfWork uow, ICurrentUserService actor)
    {
        _uow = uow;
        _actor = actor;
    }

    public async Task<Result<bool>> Handle(
        CancelMissingOutboundOrderCommand request,
        CancellationToken cancellationToken)
    {
        var order = await _uow.OutboundOrders.GetByIdAsync(request.Id, cancellationToken);
        if (order is null)
        {
            return Result<bool>.Failure("Không tìm thấy đơn xuất kho", 404);
        }

        if (!_actor.UserId.HasValue || order.CreatedBy != _actor.UserId.Value)
        {
            return Result<bool>.Failure("Chỉ sale tạo đơn được hủy đơn này", 403);
        }

        if (string.IsNullOrWhiteSpace(request.Reason))
        {
            return Result<bool>.Failure("Vui lòng nhập lý do hủy đơn xuất hàng", 400);
        }

        var activeItems = order.Items
            .Where(i => !i.ReplacedByItemId.HasValue
                    && i.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true)
                        .ToList();
        if (order.Status is not ("Picking" or "Inspected") || order.DispatchOrder != null
            || order.Items.Any(i => i.WasIssued) || activeItems.Count == 0 || activeItems.Any(item => !InventoryLifecycle.IsLostReport(item.Status)))
        {
            return Result<bool>.Failure("Chỉ được hủy đơn chưa xuất khi tất cả đàn đã được báo không tìm thấy", 409);
        }

        var accessories = GetOutboundOrderByIdQueryHandler
            .ReadAccessories(order.WorkflowData)
            .Where(item => item.Notes?.Contains("[RESTOCKED]", StringComparison.Ordinal) != true
                && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true)
            .GroupBy(item => item.AccessoryId)
            .Select(group => new
            {
                Id = group.Key,
                Quantity = group.Sum(item =>
                {
                    var match = System.Text.RegularExpressions.Regex.Match(
                        item.Notes ?? "",
                        @"^\[OUTBOUND_PICKING:status=missing;available=(\d+)\]",
                        System.Text.RegularExpressions.RegexOptions.IgnoreCase);
                    return match.Success && int.TryParse(match.Groups[1].Value, out var available) ? Math.Clamp(available, 0, item.Quantity) : item.Quantity;
                })
            })
                .ToList();
        var toReturn = new List<(Accessory Accessory, int Quantity)>();
        foreach (var row in accessories.Where(row => row.Quantity > 0))
        {
            var accessory = await _uow.Accessories.GetByIdAsync(row.Id, cancellationToken);
            if (accessory is null)
            {
                return Result<bool>.Failure($"Không tìm thấy phụ kiện ID {row.Id}", 404);
            }

            if ((long)accessory.StockQuantity + row.Quantity > int.MaxValue)
            {
                return Result<bool>.Failure("Số lượng tồn kho phụ kiện vượt giới hạn", 409);
            }

            toReturn.Add((accessory, row.Quantity));
        }
        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            foreach (var (accessory, quantity) in toReturn)
            {
                accessory.StockQuantity = checked(accessory.StockQuantity + quantity);
                accessory.UpdatedAt = DateTime.UtcNow;
                await _uow.Accessories.UpdateAsync(accessory, ct);
            }
            order.Status = "Cancelled";
            order.WorkflowData = UpdateOutboundOrderCommandHandler.UpsertWorkflowSection(order.WorkflowData, "SALE_NOTES",
                $"Lý do hủy đơn: {request.Reason.Trim()}");
            order.UpdatedAt = DateTime.UtcNow;
            order.Revision++;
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
        if (order is null)
        {
            return Result<bool>.Failure("Không tìm thấy đơn xuất kho", 404);
        }

        if (order.Status == "Completed" || order.Items.Any(i => i.WasIssued))
        {
            return Result<bool>.Failure("Không thể xóa đơn đã xuất; giữ lịch sử giao dịch và dùng luồng hoàn hàng", 409);
        }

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
    public SwapOutboundOrderItemCommandHandler(IUnitOfWork uow, ICurrentUserService? currentUser = null)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    public async Task<Result<OutboundOrderDetailDto>> Handle(SwapOutboundOrderItemCommand request, CancellationToken cancellationToken)
    {
        var order = await _uow.OutboundOrders.GetByIdAsync(request.OrderId, cancellationToken);
        if (order is null)
        {
            return Result<OutboundOrderDetailDto>.Failure("Không tìm thấy đơn xuất kho", 404);
        }

        if (string.Equals(order.Status, "Completed", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(order.Status, "Cancelled", StringComparison.OrdinalIgnoreCase))
        {
            return Result<OutboundOrderDetailDto>.Failure("Không thể đổi nhạc cụ khi đơn xuất kho đã kết thúc (Đã xuất hoặc Đã hủy)", 400);
        }

        var targetItem = order.Items.FirstOrDefault(x => x.OutboundOrderItemId == request.Dto.TargetItemId);
        if (targetItem is null)
        {
            return Result<OutboundOrderDetailDto>.Failure("Không tìm thấy sản phẩm cần đổi trong đơn xuất kho này", 404);
        }

        if (targetItem.ReplacedByItemId.HasValue)
        {
            return Result<OutboundOrderDetailDto>.Failure("Sản phẩm này đã được thay thế trước đó rồi", 400);
        }

        var awaitingReplacementPicking = order.Status == "Assigned" && order.Items.Any(i => i.ReplacedByItemId.HasValue);
        if (order.Status != "Inspected" && !awaitingReplacementPicking)
        {
            return Result<OutboundOrderDetailDto>.Failure("Chỉ đổi sản phẩm sau khi nhân viên kho gửi kết quả soạn hàng", 409);
        }

        if (!InventoryLifecycle.IsLostReport(targetItem.Status) && !InventoryLifecycle.IsDamageReport(targetItem.Status))
        {
            return Result<OutboundOrderDetailDto>.Failure("Chỉ đổi sản phẩm được báo mất hoặc hư hỏng", 409);
        }

        var targetInstrument = targetItem.Instrument ?? await _uow.Instruments.GetByIdAsync(targetItem.InstrumentId);
        if (targetInstrument is null)
        {
            return Result<OutboundOrderDetailDto>.Failure("Không tìm thấy nhạc cụ cần thay thế", 404);
        }

        var replacementInstrument = await _uow.Instruments.GetByIdAsync(request.Dto.ReplacementInstrumentId);
        if (replacementInstrument is null)
        {
            return Result<OutboundOrderDetailDto>.Failure("Không tìm thấy nhạc cụ thay thế", 404);
        }

        if (!InventoryLifecycle.CanIssue(replacementInstrument))
        {
            return Result<OutboundOrderDetailDto>.Failure($"Nhạc cụ '{replacementInstrument.InventoryNumber}' không sẵn sàng trong kho", 409);
        }

        var targetGroup = InventoryLifecycle.GetReplacementGroup(targetInstrument, reservedForOrder: true);
        if (targetGroup is null || targetGroup != InventoryLifecycle.GetReplacementGroup(replacementInstrument))
        {
            return Result<OutboundOrderDetailDto>.Failure("Chỉ được đổi cùng nhóm: Đàn mới, Đàn cũ đã sửa chữa hoặc Chờ thanh lý", 409);
        }

        if (order.Items.Any(i => i.InstrumentId == replacementInstrument.InstrumentId))
        {
            return Result<OutboundOrderDetailDto>.Failure("Nhạc cụ thay thế đã có trong phiếu xuất hoặc lịch sử đổi đàn", 409);
        }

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
                        InstrumentId = targetInstrument.InstrumentId,
                        TransactionType = "Adjustment",
                        FromLocationId = targetItem.FromLocationId,
                        ToLocationId = targetItem.FromLocationId,
                        ReferenceType = "OutboundOrder",
                        ReferenceId = order.OutboundOrderId,
                        PerformedBy = actor,
                        TransactionDate = now,
                        Notes = noteText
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
                    if (ro != null && ro.TechnicianId > 0)
                    {
                        techId = ro.TechnicianId;
                    }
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
            order.WorkflowData = string.IsNullOrWhiteSpace(order.WorkflowData) ? swapLog : $"{order.WorkflowData}\n{swapLog}";
            if (order.WorkflowData.Length > 3900)
            {
                order.WorkflowData = order.WorkflowData[^3900..];
            }

            order.Status = "Assigned";
            order.Revision++;
            await _uow.OutboundOrders.UpdateAsync(order, ct);
            await _uow.SaveChangesAsync(ct);
        }, cancellationToken);

        var refreshed = await _uow.OutboundOrders.GetByIdAsync(order.OutboundOrderId, cancellationToken);
        var allDtos = (refreshed ?? order).Items
            .Select(item => new OutboundOrderItemDto
        {
            OutboundOrderItemId = item.OutboundOrderItemId,
            InstrumentId = item.InstrumentId,
            SalePrice = item.SalePrice,
            CostPrice = item.CostPrice,
            PurchasePrice = item.Instrument?.PurchasePrice,
            CurrentCostPrice = item.Instrument?.CurrentCostPrice,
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
        })
            .ToList();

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
            ExpectedDeliveryDate = OutboundDeliverySchedule.Read(order),
            SalesChannel = order.SalesChannel,
            IsLiquidation = order.IsLiquidation,
            Status = order.Status,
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
        RuleFor(x => x.Dto.OutboundDate).Must(date => date != DateTime.MinValue);
        RuleFor(x => x.Dto.Status).Must(status => Statuses.Contains(status, StringComparer.OrdinalIgnoreCase));
        RuleFor(x => x.Dto.PaymentDetails!).SetValidator(new OutboundOrderPaymentDetailsValidator())
            .When(x => x.Dto.PaymentDetails != null);
        RuleFor(x => x.Dto.DeliveryInfo!).SetValidator(new DeliveryCoordinatesValidator())
            .When(x => x.Dto.DeliveryInfo != null);
    }
}
