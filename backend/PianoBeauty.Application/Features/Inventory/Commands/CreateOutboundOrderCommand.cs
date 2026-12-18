using FluentValidation;
using PianoBeauty.Domain;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Inventory.Queries;
using PianoBeauty.Domain.Entities;
using Microsoft.EntityFrameworkCore;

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
        {
            return Result<OutboundOrderSummaryDto>.Failure("Chưa đăng nhập", 401);
        }

        // UC3.1 Sales Staff requests use the complete customer/item contract.
        // Keep the older assignment contract below until its separate screen is
        // retired, but route the sales use case through this command endpoint.
        if (request.Dto.Items.Count > 0)
        {
            return await CreateSalesOrderAsync(request.Dto, cancellationToken);
        }

        var code = request.Dto.ReferenceDocument!.Trim();
        if (await _uow.OutboundOrders.CodeExistsAsync(code, cancellationToken: cancellationToken))
        {
            return Result<OutboundOrderSummaryDto>.Failure("Mã phiếu xuất đã tồn tại", 409);
        }

        var ids = request.Dto.InstrumentIds.Distinct().ToArray();
        var instruments = new List<Instrument>(ids.Length);
        foreach (var id in ids)
        {
            var instrument = await _uow.Instruments.GetByIdAsync(id);
            if (instrument is null)
            {
                return Result<OutboundOrderSummaryDto>.Failure($"Không tìm thấy nhạc cụ ID {id}", 404);
            }

            if (!InventoryLifecycle.CanIssue(instrument))
            {
                return Result<OutboundOrderSummaryDto>.Failure($"Nhạc cụ '{instrument.InventoryNumber}' không sẵn sàng để giao nhặt hàng", 409);
            }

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
        {
            return Result<OutboundOrderSummaryDto>.Failure("Nhân viên được phân công không hợp lệ", 400);
        }

        if (staff.Role.RoleCode is not ("WAREHOUSE_STAFF" or "STAFF" or "REPAIR_TECHNICIAN" or "TECHNICIAN"))
        {
            return Result<OutboundOrderSummaryDto>.Failure("Nhân viên phụ trách đơn xuất phải là Nhân viên kho hoặc Kỹ thuật viên", 400);
        }

        User? technician = null;
        if (hasUsedUnrepaired)
        {
            if (request.Dto.TechnicianId.HasValue && request.Dto.TechnicianId.Value > 0)
            {
                technician = await _users.GetByIdAsync(request.Dto.TechnicianId.Value, cancellationToken);
                if (technician is null || !technician.IsActive || technician.Role.RoleCode is not ("REPAIR_TECHNICIAN" or "TECHNICIAN"))
                {
                    return Result<OutboundOrderSummaryDto>.Failure("Kỹ thuật viên sửa chữa được chỉ định không hợp lệ", 400);
                }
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
                {
                    return Result<OutboundOrderSummaryDto>.Failure("Đơn xuất có đàn cũ chưa sửa chữa cần phân công Kỹ thuật viên sửa chữa (Repair Technician)", 400);
                }
            }
        }

        var now = DateTime.UtcNow;
        var order = new OutboundOrder
        {
            OrderCode = code,
            OutboundDate = now,
            Status = "Assigned",
            SalesChannel = request.Dto.SalesChannel,
            IsLiquidation = request.Dto.IsLiquidation || instruments.Any(i => InventoryLifecycle.NormalizeCondition(i.Condition) == "Unrepairable"),
            CreatedBy = _currentUser.UserId.Value,
            AssignedTo = staff.UserId,
            CreatedAt = now,
            UpdatedAt = now
        };

        try
        {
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
                            Notes = null,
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

            }, cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<OutboundOrderSummaryDto>.Failure(
                "Một hoặc nhiều nhạc cụ vừa được chọn cho đơn khác. Vui lòng tải lại danh sách và chọn lại.",
                409);
        }

        order.AssignedStaff = staff;
        return Result<OutboundOrderSummaryDto>.Success(GetOutboundOrdersQueryHandler.Map(order), 201);
    }

    private async Task<Result<OutboundOrderSummaryDto>> CreateSalesOrderAsync(
        CreateOutboundOrderDto dto, CancellationToken cancellationToken)
    {
        var code = dto.HandoverCode?.Trim();
        var generateCode = string.IsNullOrWhiteSpace(code);
        code ??= BusinessDocumentCode.Create("BG");

        var instrumentRows = dto.Items.Where(item => item.InstrumentId.HasValue).ToList();
        var instrumentIds = instrumentRows.Select(item => item.InstrumentId!.Value).ToArray();
        var instruments = new List<Instrument>(instrumentIds.Length);
        foreach (var id in instrumentIds)
        {
            var instrument = await _uow.Instruments.GetByIdAsync(id);
            if (instrument is null)
            {
                return Result<OutboundOrderSummaryDto>.Failure($"Không tìm thấy nhạc cụ ID {id}", 404);
            }

            if (!InventoryLifecycle.CanIssue(instrument))
            {
                return Result<OutboundOrderSummaryDto>.Failure(
                                $"Nhạc cụ '{instrument.InventoryNumber}' không sẵn sàng để xuất kho", 409);
            }

            instruments.Add(instrument);
        }

        var accessoryRequests = dto.Items
            .Where(item => item.AccessoryId.HasValue)
            .GroupBy(item => item.AccessoryId!.Value)
            .Select(group => new { Id = group.Key, Quantity = group.Sum(item => item.Quantity) })
                .ToList();
        var accessories = new Dictionary<long, Accessory>();
        foreach (var request in accessoryRequests)
        {
            var accessory = await _uow.Accessories.GetByIdAsync(request.Id, cancellationToken);
            if (accessory is null)
            {
                return Result<OutboundOrderSummaryDto>.Failure($"Không tìm thấy phụ kiện ID {request.Id}", 404);
            }

            if (accessory.StockQuantity < request.Quantity)
            {
                return Result<OutboundOrderSummaryDto>.Failure(
                                $"Phụ kiện '{accessory.AccessoryName}' chỉ còn {accessory.StockQuantity} {accessory.Unit}.", 409);
            }

            accessories.Add(request.Id, accessory);
        }

        var now = DateTime.UtcNow;
        var actor = await _users.GetByIdAsync(_currentUser.UserId!.Value, cancellationToken);
        var outboundCode = $"PXK-{code}";
        if (!generateCode && await _uow.OutboundOrders.CodeExistsAsync(outboundCode, cancellationToken: cancellationToken))
        {
            return Result<OutboundOrderSummaryDto>.Failure($"Mã đơn xuất '{code}' đã tồn tại", 409);
        }

        var order = new OutboundOrder
        {
            OrderCode = outboundCode,
            OutboundDate = dto.ExpectedDeliveryDate ?? now,
            Status = "Assigned",
            SalesChannel = string.IsNullOrWhiteSpace(dto.SalesChannel) ? "Retail" : dto.SalesChannel.Trim(),
            IsLiquidation = instruments.Any(item => InventoryLifecycle.NormalizeCondition(item.Condition) == "Unrepairable"),
            WorkflowData = $"[Bàn giao #{code} từ Sale: {actor?.FullName ?? actor?.Username ?? "Sale Staff"}]\n"
                + $"Khách hàng: {dto.CustomerName!.Trim()}"
                + (string.IsNullOrWhiteSpace(dto.CustomerPhone) ? "" : $" - SĐT: {dto.CustomerPhone.Trim()}")
                + (string.IsNullOrWhiteSpace(dto.DeliveryAddress) ? "" : $"\nĐịa chỉ nhận: {dto.DeliveryAddress.Trim()}")
                + (string.IsNullOrWhiteSpace(dto.Notes) ? "" : $"\nGhi chú từ Sale: {dto.Notes.Trim()}"),
            CreatedBy = _currentUser.UserId.Value,
            AssignedTo = null,
            CreatedAt = now,
            UpdatedAt = now
        };
        var deliveryDto = new CreateOrderHandoverDto
        {
            CustomerName = dto.CustomerName!,
            CustomerPhone = dto.CustomerPhone,
            DeliveryAddress = dto.DeliveryAddress,
            DeliveryInfo = dto.DeliveryInfo
        };
        order.WorkflowData = OrderHandoverDeliveryInfo.Apply(order.WorkflowData, deliveryDto);
        OutboundDeliverySchedule.Write(order, dto.ExpectedDeliveryDate);
        OutboundOrderPaymentDetailsMapping.Apply(order, dto.PaymentDetails);
        if (accessoryRequests.Count > 0)
        {
            var accessoryData = dto.Items
                .Where(item => item.AccessoryId.HasValue)
                .Select(item => new
            {
                accessoryId = item.AccessoryId!.Value,
                item.Quantity,
                item.SalePrice,
                notes = item.Notes?.Trim()
            });
            order.WorkflowData += $"\n[ACCESSORY_ITEMS:{System.Text.Json.JsonSerializer.Serialize(accessoryData)}:ACCESSORY_ITEMS]";
        }

        try
        {
            await _uow.ExecuteInTransactionAsync(async ct =>
            {
                await _uow.OutboundOrders.AddAsync(order, ct);
                await _uow.SaveChangesAsync(ct);
                if (generateCode)
                {
                    var sequence = order.OutboundOrderId;
                    var generated = $"PXK-{sequence:D4}";
                    while (await _uow.OutboundOrders.CodeExistsAsync(generated, order.OutboundOrderId, ct))
                    {
                        generated = $"PXK-{++sequence:D4}";
                    }

                    order.WorkflowData = order.WorkflowData?.Replace(
                                            $"[Bàn giao #{code} từ Sale:",
                                                $"[Bàn giao #{generated} từ Sale:",
                                                StringComparison.Ordinal);
                    order.OrderCode = generated;
                }
                foreach (var instrument in instruments)
                {
                    var input = instrumentRows.Single(item => item.InstrumentId == instrument.InstrumentId);
                    order.Items.Add(new OutboundOrderItem
                    {
                        InstrumentId = instrument.InstrumentId,
                        FromLocationId = instrument.LocationId!.Value,
                        SalePrice = instrument.SellingPrice ?? input.SalePrice,
                        CostPrice = instrument.CurrentCostPrice
                    });
                    instrument.Status = "Reserved";
                    instrument.UpdatedAt = now;
                    await _uow.Instruments.UpdateAsync(instrument, ct);
                }
                foreach (var request in accessoryRequests)
                {
                    var accessory = accessories[request.Id];
                    accessory.StockQuantity -= request.Quantity;
                    accessory.UpdatedAt = now;
                    await _uow.Accessories.UpdateAsync(accessory, ct);
                }
                await _uow.SaveChangesAsync(ct);
            }, cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<OutboundOrderSummaryDto>.Failure(
                "Một hoặc nhiều sản phẩm vừa được giữ cho đơn khác. Vui lòng tải lại và chọn lại.", 409);
        }

        order.Creator = actor;
        return Result<OutboundOrderSummaryDto>.Success(GetOutboundOrdersQueryHandler.Map(order), 201);
    }
}

public sealed class CreateOutboundOrderCommandValidator : AbstractValidator<CreateOutboundOrderCommand>
{
    public CreateOutboundOrderCommandValidator()
    {
        RuleFor(x => x.Dto.SalesChannel).Must(BusinessAccounting.IsSalesChannel);
        When(x => x.Dto.Items.Count == 0, () =>
        {
            RuleFor(x => x.Dto.ReferenceDocument).NotEmpty().MaximumLength(100);
            RuleFor(x => x.Dto.AssignedTo).GreaterThan(0);
            RuleFor(x => x.Dto.InstrumentIds).NotEmpty()
                .Must(ids => ids.All(id => id > 0) && ids.Distinct().Count() == ids.Count);
        });
        When(x => x.Dto.Items.Count > 0, () =>
        {
            RuleFor(x => x.Dto.CustomerName).NotEmpty().MaximumLength(255);
            RuleFor(x => x.Dto.DeliveryAddress).NotEmpty().MaximumLength(1000);
            RuleFor(x => x.Dto.PaymentDetails).NotNull()
                .SetValidator(new OutboundOrderPaymentDetailsValidator()!);
            RuleFor(x => x.Dto.Items).Must(items => items.All(item =>
                    item.InstrumentId.HasValue != item.AccessoryId.HasValue
                    && item.Quantity > 0
                    && (!item.InstrumentId.HasValue || item.Quantity == 1)))
                .WithMessage("Mỗi dòng phải chọn đúng một sản phẩm; số lượng đàn phải bằng 1.");
            RuleFor(x => x.Dto.Items).Must(items => items
                .Where(item => item.InstrumentId.HasValue)
                    .Select(item => item.InstrumentId!.Value)
                        .Distinct()
                        .Count()
                    == items.Count(item => item.InstrumentId.HasValue))
                .WithMessage("Không được chọn trùng nhạc cụ.");
            When(x => x.Dto.DeliveryInfo != null, () =>
                RuleFor(x => x.Dto.DeliveryInfo!).SetValidator(new DeliveryCoordinatesValidator()));
        });
    }
}
