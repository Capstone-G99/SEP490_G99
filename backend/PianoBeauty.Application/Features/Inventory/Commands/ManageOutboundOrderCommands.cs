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

        if (string.Equals(newStatus, "Assigned", StringComparison.OrdinalIgnoreCase))
        {
            if (!order.AssignedTo.HasValue && (!request.Dto.AssignedTo.HasValue || request.Dto.AssignedTo.Value <= 0))
            {
                return Result<OutboundOrderSummaryDto>.Failure("Vui lòng phân công nhân viên phụ trách trước khi duyệt đơn", 400);
            }
        }


        var now = DateTime.UtcNow;
        var actor = _currentUser?.UserId ?? order.CreatedBy;

        if (request.Dto.Items is not null && request.Dto.Items.Count > 0)
        {
            foreach (var itemDto in request.Dto.Items)
            {
                var item = order.Items.FirstOrDefault(i => i.OutboundOrderItemId == itemDto.OutboundOrderItemId);
                if (item is not null)
                {
                    var requestedInspection = itemDto.Status?.Trim().ToLowerInvariant();
                    if (item.RepairOrderId.HasValue && requestedInspection is "pass" or "unrepairable"
                        && !string.Equals(item.Status, requestedInspection, StringComparison.OrdinalIgnoreCase))
                    {
                        var repairOrder = await _uow.RepairOrders.GetByIdAsync(item.RepairOrderId.Value, cancellationToken);
                        if (repairOrder != null && repairOrder.Status is not ("PENDING" or "INSPECTING"))
                            return Result<OutboundOrderSummaryDto>.Failure("Báo cáo kiểm định đã được gửi hoặc đang xử lý; không thể cập nhật kết quả tại đơn xuất.", 409);

                        if (_repairParts != null && (await _repairParts.GetAllAsync(repairOrderId: item.RepairOrderId.Value, cancellationToken: cancellationToken)).Count > 0)
                            return Result<OutboundOrderSummaryDto>.Failure("Báo cáo kiểm định đã kèm linh kiện; không thể đổi trạng thái Đang kiểm định.", 409);
                    }
                    if (InventoryLifecycle.NormalizeCondition(item.Instrument?.Condition) == "Unrepairable"
                        && InventoryLifecycle.IsDamageReport(itemDto.Status))
                        return Result<OutboundOrderSummaryDto>.Failure("Nhạc cụ Chờ thanh lý chỉ được chọn Đạt hoặc Mất", 400);
                    if (oldStatus == "Inspected" && (!string.Equals(item.Status, itemDto.Status, StringComparison.OrdinalIgnoreCase)
                        || !string.Equals(item.Notes?.Trim() ?? "", itemDto.Notes?.Trim() ?? "", StringComparison.Ordinal)))
                        return Result<OutboundOrderSummaryDto>.Failure("Kết quả soạn hàng đã gửi; không thể thay đổi khi duyệt xuất", 409);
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
            var currentIds = order.Items.Where(x => !x.ReplacedByItemId.HasValue).Select(x => x.InstrumentId).ToList();

            var idsToRemove = currentIds.Except(newIds).ToList();
            var idsToAdd = newIds.Except(currentIds).ToList();

            foreach (var id in idsToRemove)
            {
                var item = order.Items.First(x => x.InstrumentId == id && !x.ReplacedByItemId.HasValue);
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
            && InventoryLifecycle.NormalizeCondition(i.Instrument?.Condition) == "Unrepairable"
            && InventoryLifecycle.IsDamageReport(i.Status)))
            return Result<OutboundOrderSummaryDto>.Failure("Nhạc cụ Chờ thanh lý chỉ được chọn Đạt hoặc Mất", 400);
        if (newStatus == "Inspected" && order.Items.Where(i => !i.ReplacedByItemId.HasValue).Any(i =>
            !string.Equals(i.Status, "pass", StringComparison.OrdinalIgnoreCase)
            && !string.Equals(i.Status, "unrepairable", StringComparison.OrdinalIgnoreCase)
            && !InventoryLifecycle.IsLostReport(i.Status) && !InventoryLifecycle.IsDamageReport(i.Status)))
            return Result<OutboundOrderSummaryDto>.Failure("Cần báo cáo kết quả soạn cho tất cả sản phẩm", 409);
        if (newStatus == "Completed")
        {
            if (oldStatus != "Inspected") return Result<OutboundOrderSummaryDto>.Failure("Đơn chưa được soạn và báo cáo kiểm xuất", 409);
            var activeItems = order.Items.Where(i => !i.ReplacedByItemId.HasValue && !itemsToRemove.Contains(i)).ToList();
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
        order.Remarks = request.Dto.Remarks?.Trim();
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
            if (_repairDetails != null && request.Dto.Items is not null)
            {
                foreach (var itemDto in request.Dto.Items.Where(x => x.Status?.Trim().ToLowerInvariant() is "pass" or "unrepairable"))
                {
                    var item = order.Items.FirstOrDefault(i => i.OutboundOrderItemId == itemDto.OutboundOrderItemId);
                    if (item?.RepairOrderId.HasValue != true) continue;
                    var repairOrder = await _uow.RepairOrders.GetByIdAsync(item!.RepairOrderId!.Value, ct);
                    if (repairOrder == null || repairOrder.Status is not ("PENDING" or "INSPECTING")) continue;

                    var result = itemDto.Status!.Trim().ToLowerInvariant();
                    var details = await _repairDetails.GetAllAsync(repairOrderId: repairOrder.RepairOrderId, cancellationToken: ct);
                    var marker = $"OUTBOUND_INSPECTION:{item.OutboundOrderItemId}";
                    if (!details.Any(d => d.Notes?.Contains(marker, StringComparison.Ordinal) == true))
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
                    order.Items.Remove(item);
                    var instrument = item.Instrument ?? await _uow.Instruments.GetByIdAsync(item.InstrumentId);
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
                    var statusNorm = instrument.Status?.Trim().ToLowerInvariant() ?? "";
                    var isUsedUnrepaired = condNorm == "Used" && statusNorm is not ("repaired" or "đã sửa chữa");

                    long? repairOrderId = null;
                    if (isUsedUnrepaired)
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

                    order.Items.Add(new PianoBeauty.Domain.Entities.OutboundOrderItem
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
                foreach (var item in order.Items.Where(i => !i.ReplacedByItemId.HasValue && !itemsToRemove.Contains(i)))
                {
                    if (!item.RepairOrderId.HasValue)
                    {
                        var inst = item.Instrument ?? await _uow.Instruments.GetByIdAsync(item.InstrumentId);
                        if (inst != null)
                        {
                            var condNorm = InventoryLifecycle.NormalizeCondition(inst.Condition);
                            var statusNorm = inst.Status?.Trim().ToLowerInvariant() ?? "";
                            var isUsedUnrepaired = condNorm == "Used" && statusNorm is not ("repaired" or "đã sửa chữa");
                            if (isUsedUnrepaired)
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
                        if (existingRo != null)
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
                    if (item.ReplacedByItemId.HasValue || (item.InventoryTransactionId.HasValue && !item.WasIssued)) continue;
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
                    var instrument = item.Instrument ?? await _uow.Instruments.GetByIdAsync(item.InstrumentId);
                    if (instrument is not null && string.Equals(instrument.Status, "Reserved", StringComparison.OrdinalIgnoreCase))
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
