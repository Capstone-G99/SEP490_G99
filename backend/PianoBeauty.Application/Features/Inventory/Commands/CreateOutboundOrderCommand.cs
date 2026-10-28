using FluentValidation;
using PianoBeauty.Domain;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Inventory.Queries;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Inventory.Commands;

public record CreateOutboundOrderCommand(CreateOutboundOrderDto Dto)
    : IRequest<Result<OutboundOrderSummaryDto>>;

public sealed class CreateOutboundOrderCommandHandler
    : IRequestHandler<CreateOutboundOrderCommand, Result<OutboundOrderSummaryDto>>
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;
    private readonly IUserRepository _users;

    public CreateOutboundOrderCommandHandler(IUnitOfWork uow, ICurrentUserService currentUser, IUserRepository users)
    {
        _uow = uow;
        _currentUser = currentUser;
        _users = users;
    }

    public async Task<Result<OutboundOrderSummaryDto>> Handle(CreateOutboundOrderCommand request, CancellationToken cancellationToken)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.UserId is null)
            return Result<OutboundOrderSummaryDto>.Failure("Chưa đăng nhập", 401);

        var code = request.Dto.ReferenceDocument.Trim();
        if (await _uow.OutboundOrders.CodeExistsAsync(code, cancellationToken: cancellationToken))
            return Result<OutboundOrderSummaryDto>.Failure("Mã phiếu xuất đã tồn tại", 409);

        var ids = request.Dto.InstrumentIds.Distinct().ToArray();
        var instruments = new List<Instrument>();
        foreach (var id in ids)
        {
            var instrument = await _uow.Instruments.GetByIdAsync(id);
            if (instrument is null) return Result<OutboundOrderSummaryDto>.Failure($"Không tìm thấy nhạc cụ ID {id}", 404);
            if (!InventoryLifecycle.CanIssue(instrument))
                return Result<OutboundOrderSummaryDto>.Failure($"Nhạc cụ '{instrument.InventoryNumber}' không sẵn sàng để giao nhặt hàng", 409);
            instruments.Add(instrument);
        }

        var hasUsedUnrepaired = instruments.Any(i =>
        {
            var cond = InventoryLifecycle.NormalizeCondition(i.Condition);
            var status = i.Status?.Trim().ToLowerInvariant() ?? "";
            return cond == "Used" && status is not ("repaired" or "đã sửa chữa");
        });

        var staff = await _users.GetByIdAsync(request.Dto.AssignedTo, cancellationToken);
        if (staff is null || !staff.IsActive)
            return Result<OutboundOrderSummaryDto>.Failure("Nhân viên được phân công không hợp lệ", 400);

        if (staff.Role.RoleCode is not ("WAREHOUSE_STAFF" or "STAFF" or "REPAIR_TECHNICIAN" or "TECHNICIAN"))
            return Result<OutboundOrderSummaryDto>.Failure("Nhân viên phụ trách đơn xuất phải là Nhân viên kho hoặc Kỹ thuật viên", 400);

        User? technician = null;
        if (hasUsedUnrepaired)
        {
            if (request.Dto.TechnicianId.HasValue && request.Dto.TechnicianId.Value > 0)
            {
                technician = await _users.GetByIdAsync(request.Dto.TechnicianId.Value, cancellationToken);
                if (technician is null || !technician.IsActive || technician.Role.RoleCode is not ("REPAIR_TECHNICIAN" or "TECHNICIAN"))
                    return Result<OutboundOrderSummaryDto>.Failure("Kỹ thuật viên sửa chữa được chỉ định không hợp lệ", 400);
            }
            else if (staff.Role.RoleCode is ("REPAIR_TECHNICIAN" or "TECHNICIAN"))
            {
                technician = staff;
            }
            else
            {
                var allUsers = await _users.GetAllAsync(cancellationToken);
                technician = allUsers.FirstOrDefault(u => u.IsActive && u.Role.RoleCode is ("REPAIR_TECHNICIAN" or "TECHNICIAN"));
                if (technician is null)
                    return Result<OutboundOrderSummaryDto>.Failure("Đơn xuất có đàn cũ chưa sửa chữa cần phân công Kỹ thuật viên sửa chữa (Repair Technician)", 400);
            }
        }

        var older = InventoryLifecycle.FindFifoViolation(await _uow.Instruments.GetAllAsync(), instruments);
        if (older != null)
        {
            if (!request.Dto.ConfirmFifoOverride)
                return Result<OutboundOrderSummaryDto>.Failure($"FIFO: cần ưu tiên nhạc cụ có Serial '{older.SerialNumber ?? "Chưa có serial"}' nhập kho trước", 409);

            var owner = await _users.GetByIdAsync(_currentUser.UserId.Value, cancellationToken);
            if (owner is null || !owner.IsActive || owner.Role.RoleCode is not ("BUSINESS_OWNER" or "ADMIN"))
                return Result<OutboundOrderSummaryDto>.Failure("Chỉ Owner mới có thể xác nhận tạo phiếu xuất không theo FIFO", 403);
        }
        var now = DateTime.UtcNow;
        var order = new OutboundOrder
        {
            OrderCode = code,
            OutboundDate = now,
            Status = "Assigned",
            SalesChannel = request.Dto.SalesChannel,
            IsLiquidation = request.Dto.IsLiquidation || instruments.Any(i => InventoryLifecycle.NormalizeCondition(i.Condition) == "Unrepairable"),
            Remarks = request.Dto.Remarks?.Trim(),
            CreatedBy = _currentUser.UserId.Value,
            AssignedTo = staff.UserId,
            CreatedAt = now,
            UpdatedAt = now
        };

        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            await _uow.OutboundOrders.AddAsync(order, ct);
            foreach (var instrument in instruments)
            {
                var condNorm = InventoryLifecycle.NormalizeCondition(instrument.Condition);
                var statusNorm = instrument.Status?.Trim().ToLowerInvariant() ?? "";
                var isUsedUnrepaired = condNorm == "Used" && statusNorm is not ("repaired" or "đã sửa chữa");

                long? repairOrderId = null;
                if (isUsedUnrepaired)
                {
                    var repairOrder = new RepairOrder
                    {
                        InstrumentId = instrument.InstrumentId,
                        TechnicianId = technician!.UserId,
                        Status = "PENDING",
                        Notes = $"Nhiệm vụ sửa chữa tự động theo phiếu xuất {order.OrderCode}",
                        CreatedAt = now,
                        UpdatedAt = now
                    };
                    await _uow.RepairOrders.AddAsync(repairOrder, ct);
                    repairOrderId = repairOrder.RepairOrderId;
                }

                order.Items.Add(new OutboundOrderItem
                {
                    InstrumentId = instrument.InstrumentId,
                    SalePrice = instrument.SellingPrice,
                    FromLocationId = instrument.LocationId!.Value,
                    RepairOrderId = repairOrderId
                });
                instrument.Status = "Reserved";
                instrument.UpdatedAt = now;
                await _uow.Instruments.UpdateAsync(instrument, ct);
            }

            await _uow.SaveChangesAsync(ct);

            if (request.Dto.HandoverId.HasValue)
            {
                var handover = await _uow.OrderHandovers.GetByIdAsync(request.Dto.HandoverId.Value, ct);
                if (handover != null)
                {
                    handover.Status = "WAITING_PICKING";
                    handover.OutboundOrderId = order.OutboundOrderId;
                    handover.OutboundOrder = order;
                    handover.UpdatedAt = now;
                    await _uow.OrderHandovers.UpdateAsync(handover, ct);
                    await _uow.SaveChangesAsync(ct);
                }
            }
        }, cancellationToken);

        order.AssignedStaff = staff;
        return Result<OutboundOrderSummaryDto>.Success(GetOutboundOrdersQueryHandler.Map(order), 201);
    }
}

public sealed class CreateOutboundOrderCommandValidator : AbstractValidator<CreateOutboundOrderCommand>
{
    public CreateOutboundOrderCommandValidator()
    {
        RuleFor(x => x.Dto.SalesChannel).Must(BusinessAccounting.IsSalesChannel);
        RuleFor(x => x.Dto.ReferenceDocument).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Dto.AssignedTo).GreaterThan(0);
        RuleFor(x => x.Dto.InstrumentIds).NotEmpty().Must(ids => ids.All(id => id > 0) && ids.Distinct().Count() == ids.Count);
        RuleFor(x => x.Dto.Remarks).MaximumLength(4000);
    }
}
