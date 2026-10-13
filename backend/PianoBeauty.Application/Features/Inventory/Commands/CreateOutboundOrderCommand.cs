using FluentValidation;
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

        var staff = await _users.GetByIdAsync(request.Dto.AssignedTo, cancellationToken);
        if (staff is null || !staff.IsActive || staff.Role.RoleCode is not ("WAREHOUSE_STAFF" or "STAFF"))
            return Result<OutboundOrderSummaryDto>.Failure("Nhân viên kho được giao không hợp lệ", 400);

        var code = request.Dto.ReferenceDocument.Trim();
        if (await _uow.OutboundOrders.CodeExistsAsync(code, cancellationToken: cancellationToken))
            return Result<OutboundOrderSummaryDto>.Failure("Mã phiếu xuất đã tồn tại", 409);

        var ids = request.Dto.InstrumentIds.Distinct().ToArray();
        var instruments = new List<Instrument>();
        foreach (var id in ids)
        {
            var instrument = await _uow.Instruments.GetByIdAsync(id);
            if (instrument is null) return Result<OutboundOrderSummaryDto>.Failure($"Không tìm thấy nhạc cụ ID {id}", 404);
            if (instrument.Status != "Available" || instrument.WarehouseId is null || instrument.LocationId is null)
                return Result<OutboundOrderSummaryDto>.Failure($"Nhạc cụ '{instrument.InventoryNumber}' không sẵn sàng để giao nhặt hàng", 409);

            var cond = instrument.Condition?.Trim().ToLowerInvariant() ?? "";
            var isExportable = cond is "new" or "mới" or "đàn mới"
                or "used" or "old" or "cũ" or "đàn cũ"
                or "repaired" or "đã sửa chữa" or "refurbished" or "phục hồi";
            if (!isExportable)
                return Result<OutboundOrderSummaryDto>.Failure($"Nhạc cụ '{instrument.InventoryNumber}' có tình trạng '{instrument.Condition}' không hợp lệ để xuất kho", 400);

            instruments.Add(instrument);
        }

        var now = DateTime.UtcNow;
        var order = new OutboundOrder
        {
            OrderCode = code,
            OutboundDate = now,
            Status = "Assigned",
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
                order.Items.Add(new OutboundOrderItem
                {
                    InstrumentId = instrument.InstrumentId,
                    FromWarehouseId = instrument.WarehouseId!.Value,
                    FromLocationId = instrument.LocationId!.Value
                });
                instrument.Status = "Reserved";
                instrument.UpdatedAt = now;
                await _uow.Instruments.UpdateAsync(instrument, ct);
            }
            await _uow.SaveChangesAsync(ct);
        }, cancellationToken);

        order.AssignedStaff = staff;
        return Result<OutboundOrderSummaryDto>.Success(GetOutboundOrdersQueryHandler.Map(order), 201);
    }
}

public sealed class CreateOutboundOrderCommandValidator : AbstractValidator<CreateOutboundOrderCommand>
{
    public CreateOutboundOrderCommandValidator()
    {
        RuleFor(x => x.Dto.ReferenceDocument).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Dto.AssignedTo).GreaterThan(0);
        RuleFor(x => x.Dto.InstrumentIds).NotEmpty().Must(ids => ids.All(id => id > 0) && ids.Distinct().Count() == ids.Count);
        RuleFor(x => x.Dto.Remarks).MaximumLength(1000);
    }
}
