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

        if (request.Dto.Items == null || request.Dto.Items.Count == 0)
            return Result<OrderHandoverSummaryDto>.Failure("Cần chọn ít nhất 1 cây đàn để bàn giao", 400);

        var instrumentIds = request.Dto.Items.Select(x => x.InstrumentId).Distinct().ToList();
        var instruments = new List<Instrument>();

        foreach (var id in instrumentIds)
        {
            var inst = await _uow.Instruments.GetByIdAsync(id);
            if (inst == null)
                return Result<OrderHandoverSummaryDto>.Failure($"Không tìm thấy nhạc cụ ID {id}", 404);
            instruments.Add(inst);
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

            await _uow.SaveChangesAsync(ct);

            handover.OutboundOrderId = outboundOrder.OutboundOrderId;
            handover.OutboundOrder = outboundOrder;

            foreach (var itemDto in request.Dto.Items)
            {
                var inst = instruments.First(x => x.InstrumentId == itemDto.InstrumentId);
                handover.Items.Add(new OrderHandoverItem
                {
                    InstrumentId = inst.InstrumentId,
                    SalePrice = inst.SellingPrice ?? itemDto.SalePrice,
                    Notes = itemDto.Notes?.Trim()
                });
            }

            await _uow.OrderHandovers.AddAsync(handover, ct);
            await _uow.SaveChangesAsync(ct);
        }, cancellationToken);

        var totalAmount = handover.Items.Sum(i => i.SalePrice ?? 0);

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

    public CancelOrderHandoverCommandHandler(IUnitOfWork uow, ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    public async Task<Result<bool>> Handle(CancelOrderHandoverCommand request, CancellationToken cancellationToken)
    {
        var handover = await _uow.OrderHandovers.GetByIdAsync(request.Id, cancellationToken);
        if (handover == null)
            return Result<bool>.Failure("Không tìm thấy đơn bàn giao", 404);

        if (handover.Status == "OUTBOUND_CREATED")
            return Result<bool>.Failure("Đơn bàn giao này đã được Owner tạo phiếu xuất, không thể hủy", 400);

        var now = DateTime.UtcNow;
        handover.Status = "CANCELLED";
        if (!string.IsNullOrWhiteSpace(request.Reason))
        {
            handover.Notes = string.IsNullOrWhiteSpace(handover.Notes)
                ? $"Lý do hủy: {request.Reason.Trim()}"
                : $"{handover.Notes}\nLý do hủy: {request.Reason.Trim()}";
        }

        if (handover.OutboundOrderId.HasValue)
        {
            var outbound = await _uow.OutboundOrders.GetByIdAsync(handover.OutboundOrderId.Value, cancellationToken);
            if (outbound != null && outbound.Status == "PendingReview")
            {
                outbound.Status = "Cancelled";
                outbound.UpdatedAt = now;
                foreach (var item in outbound.Items)
                {
                    var instrument = item.Instrument ?? await _uow.Instruments.GetByIdAsync(item.InstrumentId);
                    if (instrument != null && string.Equals(instrument.Status, "Reserved", StringComparison.OrdinalIgnoreCase))
                    {
                        var condNorm = InventoryLifecycle.NormalizeCondition(instrument.Condition);
                        instrument.Status = condNorm == "Unrepairable" ? "PendingDisposal" : (condNorm == "Used" ? "Out-for-repair" : "Available");
                        instrument.UpdatedAt = now;
                        await _uow.Instruments.UpdateAsync(instrument, cancellationToken);
                    }
                }
                await _uow.OutboundOrders.UpdateAsync(outbound, cancellationToken);
            }
        }

        await _uow.OrderHandovers.UpdateAsync(handover, cancellationToken);

        return Result<bool>.Success(true);
    }
}

public sealed class CreateOrderHandoverCommandValidator : AbstractValidator<CreateOrderHandoverCommand>
{
    public CreateOrderHandoverCommandValidator()
    {
        RuleFor(x => x.Dto.CustomerName).NotEmpty().WithMessage("Tên khách hàng không được để trống");
        RuleFor(x => x.Dto.DeliveryAddress).NotEmpty().WithMessage("Địa chỉ giao hàng không được để trống");
        RuleFor(x => x.Dto.Items).NotEmpty().WithMessage("Cần chọn ít nhất 1 cây đàn");
    }
}

