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
public record CancelOrderHandoverCommand(long Id, string? Reason = null) : IRequest<Result<bool>>;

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
        if (string.IsNullOrWhiteSpace(code))
        {
            code = $"BG-{DateTime.UtcNow:yyyyMMdd}-{Random.Shared.Next(1000, 9999)}";
        }

        if (await _uow.OrderHandovers.CodeExistsAsync(code, cancellationToken: cancellationToken))
            return Result<OrderHandoverSummaryDto>.Failure($"Mã đơn bàn giao '{code}' đã tồn tại", 409);

        if (request.Dto.Items == null || !request.Dto.Items.Any(item => item.InstrumentId.HasValue))
            return Result<OrderHandoverSummaryDto>.Failure("Đơn bàn giao phải có ít nhất 1 cây đàn", 400);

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
            Status = "PendingReview", // Chờ xem xét
            SalesChannel = string.IsNullOrWhiteSpace(request.Dto.SalesChannel) ? "Retail" : request.Dto.SalesChannel.Trim(),
            IsLiquidation = instruments.Any(i => InventoryLifecycle.NormalizeCondition(i.Condition) == "Unrepairable"),
            Remarks = $"[Bàn giao #{code} từ Sale: {staff?.FullName ?? staff?.Username ?? "Sale Staff"}]\n" +
                      $"Khách hàng: {request.Dto.CustomerName.Trim()}" +
                      (string.IsNullOrWhiteSpace(request.Dto.CustomerPhone) ? "" : $" - SĐT: {request.Dto.CustomerPhone.Trim()}") +
                      (string.IsNullOrWhiteSpace(request.Dto.DeliveryAddress) ? "" : $"\nĐịa chỉ nhận: {request.Dto.DeliveryAddress.Trim()}") +
                      (string.IsNullOrWhiteSpace(request.Dto.Notes) ? "" : $"\nGhi chú từ Sale: {request.Dto.Notes.Trim()}"),
            CreatedBy = _currentUser.UserId.Value,
            AssignedTo = null, // Chờ Owner xem xét và phân công nhân viên
            CreatedAt = now,
            UpdatedAt = now
        };

        var handover = new OrderHandover
        {
            HandoverCode = code,
            SaleStaffId = _currentUser.UserId.Value,
            CustomerName = request.Dto.CustomerName.Trim(),
            CustomerPhone = request.Dto.CustomerPhone?.Trim(),
            DeliveryAddress = request.Dto.DeliveryAddress?.Trim(),
            SalesChannel = outboundOrder.SalesChannel,
            ExpectedDeliveryDate = request.Dto.ExpectedDeliveryDate,
            Status = "PENDING",
            Notes = request.Dto.Notes?.Trim(),
            CreatedAt = now,
            UpdatedAt = now
        };

        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            await _uow.OutboundOrders.AddAsync(outboundOrder, ct);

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

            await _uow.OrderHandovers.AddAsync(handover, ct);
            await _uow.SaveChangesAsync(ct);
        }, cancellationToken);

        var totalAmount = handover.Items.Sum(i => (i.SalePrice ?? 0) * i.Quantity);

        return Result<OrderHandoverSummaryDto>.Success(new OrderHandoverSummaryDto
        {
            OrderHandoverId = handover.OrderHandoverId,
            HandoverCode = handover.HandoverCode,
            SaleStaffId = handover.SaleStaffId,
            SaleStaffName = staff?.FullName ?? staff?.Username ?? "Sale Staff",
            CustomerName = handover.CustomerName,
            CustomerPhone = handover.CustomerPhone,
            DeliveryAddress = handover.DeliveryAddress,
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

public sealed class CancelOrderHandoverCommandHandler : IRequestHandler<CancelOrderHandoverCommand, Result<bool>>
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;
    private readonly IUserRepository? _users;

    public CancelOrderHandoverCommandHandler(IUnitOfWork uow, ICurrentUserService currentUser, IUserRepository? users = null)
    {
        _uow = uow;
        _currentUser = currentUser;
        _users = users;
    }

    public async Task<Result<bool>> Handle(CancelOrderHandoverCommand request, CancellationToken cancellationToken)
    {
        var handover = await _uow.OrderHandovers.GetByIdAsync(request.Id, cancellationToken);
        if (handover == null)
            return Result<bool>.Failure("Không tìm thấy đơn bàn giao", 404);

        if (handover.Status == "CANCELLED") return Result<bool>.Success(true);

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
                var usedItemsMissingTask = outbound.Items
                    .Where(item => !item.RepairOrderId.HasValue
                        && InventoryLifecycle.NormalizeCondition(item.Instrument?.Condition) == "Used")
                    .ToList();
                long? fallbackTechnicianId = null;
                if (usedItemsMissingTask.Count > 0)
                {
                    var linkedRepairId = outbound.Items.FirstOrDefault(item => item.RepairOrderId.HasValue)?.RepairOrderId;
                    if (linkedRepairId.HasValue)
                        fallbackTechnicianId = (await _uow.RepairOrders.GetByIdAsync(linkedRepairId.Value, ct))?.TechnicianId;
                    if (!fallbackTechnicianId.HasValue && _users != null)
                        fallbackTechnicianId = (await _users.GetAllAsync(ct)).FirstOrDefault(user => user.IsActive
                            && user.Role?.RoleCode is "REPAIR_TECHNICIAN" or "TECHNICIAN")?.UserId;
                }
                foreach (var item in outbound.Items)
                {
                    var instrument = item.Instrument ?? await _uow.Instruments.GetByIdAsync(item.InstrumentId);
                    if (instrument != null && string.Equals(instrument.Status, "Reserved", StringComparison.OrdinalIgnoreCase))
                    {
                        var condNorm = InventoryLifecycle.NormalizeCondition(instrument.Condition);
                        instrument.Status = condNorm == "Unrepairable" ? "PendingDisposal" : (condNorm == "Used" ? "Out-for-repair" : "Available");
                        instrument.UpdatedAt = now;
                        await _uow.Instruments.UpdateAsync(instrument, ct);
                    }
                    if (instrument != null && !item.RepairOrderId.HasValue
                        && InventoryLifecycle.NormalizeCondition(instrument.Condition) == "Used"
                        && fallbackTechnicianId.HasValue)
                    {
                        var repairOrder = await _uow.RepairOrders.AddAsync(new RepairOrder
                        {
                            InstrumentId = instrument.InstrumentId,
                            TechnicianId = fallbackTechnicianId.Value,
                            Status = "PENDING",
                            Notes = $"Kiểm định đàn cũ từ đơn bàn giao {handover.HandoverCode} đã hủy",
                            CreatedAt = now,
                            UpdatedAt = now
                        }, ct);
                        item.RepairOrderId = repairOrder.RepairOrderId;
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
        RuleFor(x => x.Dto.CustomerName).NotEmpty().WithMessage("Tên khách hàng không được để trống");
        RuleFor(x => x.Dto.DeliveryAddress).NotEmpty().WithMessage("Địa chỉ giao hàng không được để trống");
        RuleFor(x => x.Dto.Items).NotEmpty().WithMessage("Cần chọn ít nhất 1 sản phẩm");
    }
}

