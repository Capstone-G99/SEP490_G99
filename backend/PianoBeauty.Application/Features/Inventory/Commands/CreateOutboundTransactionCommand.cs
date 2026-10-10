using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Inventory.Commands;

/// <summary>
/// Issues one or more available instruments from inventory as one logical
/// outbound operation. Each instrument receives its own append-only movement.
/// </summary>
public record CreateOutboundTransactionCommand(CreateOutboundTransactionDto Dto)
    : IRequest<Result<OutboundTransactionResultDto>>;

public sealed class CreateOutboundTransactionCommandHandler
    : IRequestHandler<CreateOutboundTransactionCommand, Result<OutboundTransactionResultDto>>
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public CreateOutboundTransactionCommandHandler(
        IUnitOfWork uow,
        ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    public async Task<Result<OutboundTransactionResultDto>> Handle(
        CreateOutboundTransactionCommand request,
        CancellationToken cancellationToken)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.UserId is null)
        {
            return Result<OutboundTransactionResultDto>.Failure("Chưa đăng nhập", 401);
        }

        var instrumentIds = request.Dto.InstrumentIds.Distinct().ToArray();
        if (instrumentIds.Length == 0)
        {
            return Result<OutboundTransactionResultDto>.Failure(
                "Phải chọn ít nhất một nhạc cụ để xuất kho", 400);
        }

        if (instrumentIds.Length != request.Dto.InstrumentIds.Count)
        {
            return Result<OutboundTransactionResultDto>.Failure(
                "Danh sách nhạc cụ không được chứa ID trùng lặp", 400);
        }

        var referenceDocument = request.Dto.ReferenceDocument?.Trim();
        if (string.IsNullOrWhiteSpace(referenceDocument))
        {
            return Result<OutboundTransactionResultDto>.Failure(
                "Số chứng từ xuất kho không được để trống", 400);
        }

        var instruments = new List<Instrument>(instrumentIds.Length);
        foreach (var instrumentId in instrumentIds)
        {
            var instrument = await _uow.Instruments.GetByIdAsync(instrumentId);
            if (instrument is null)
            {
                return Result<OutboundTransactionResultDto>.Failure(
                    $"Không tìm thấy nhạc cụ ID {instrumentId}", 404);
            }

            if (!string.Equals(instrument.Status, "Available", StringComparison.Ordinal))
            {
                return Result<OutboundTransactionResultDto>.Failure(
                    $"Nhạc cụ '{instrument.InventoryNumber}' không ở trạng thái Available", 409);
            }

            if (instrument.WarehouseId is null || instrument.LocationId is null)
            {
                return Result<OutboundTransactionResultDto>.Failure(
                    $"Nhạc cụ '{instrument.InventoryNumber}' chưa có vị trí kho hợp lệ", 409);
            }

            instruments.Add(instrument);
        }

        var performedBy = _currentUser.UserId.Value;
        var issuedAt = DateTime.UtcNow;
        var remarks = request.Dto.Remarks?.Trim();
        var createdTransactions = new List<InventoryTransaction>(instruments.Count);
        var order = new OutboundOrder
        {
            OrderCode = referenceDocument,
            OutboundDate = issuedAt,
            Status = "Completed",
            Remarks = remarks,
            CreatedBy = performedBy,
            CreatedAt = issuedAt,
            UpdatedAt = issuedAt
        };

        if (await _uow.OutboundOrders.CodeExistsAsync(referenceDocument, cancellationToken: cancellationToken))
        {
            return Result<OutboundTransactionResultDto>.Failure("Mã phiếu xuất đã tồn tại", 409);
        }

        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            await _uow.OutboundOrders.AddAsync(order, ct);
            foreach (var instrument in instruments)
            {
                var transaction = await _uow.InventoryTransactions.AddAsync(
                    new InventoryTransaction
                    {
                        InstrumentId = instrument.InstrumentId,
                        TransactionType = "Outbound",
                        FromWarehouseId = instrument.WarehouseId,
                        FromLocationId = instrument.LocationId,
                        ToWarehouseId = null,
                        ToLocationId = null,
                        ReferenceType = referenceDocument,
                        ReferenceId = order.OutboundOrderId,
                        PerformedBy = performedBy,
                        TransactionDate = issuedAt,
                        Notes = remarks
                    }, ct);

                createdTransactions.Add(transaction);
                order.Items.Add(new OutboundOrderItem
                {
                    InstrumentId = instrument.InstrumentId,
                    FromWarehouseId = instrument.WarehouseId!.Value,
                    FromLocationId = instrument.LocationId!.Value,
                    InventoryTransactionId = transaction.InventoryTransactionId
                });
                instrument.Status = "Sold";
                instrument.WarehouseId = null;
                instrument.LocationId = null;
                instrument.UpdatedAt = issuedAt;
                await _uow.Instruments.UpdateAsync(instrument, ct);
            }
            await _uow.SaveChangesAsync(ct);
        }, cancellationToken);

        var items = instruments.Zip(createdTransactions, (instrument, transaction) =>
            new OutboundTransactionItemResultDto
            {
                InventoryTransactionId = transaction.InventoryTransactionId,
                InstrumentId = instrument.InstrumentId,
                InventoryNumber = instrument.InventoryNumber,
                FromWarehouseId = transaction.FromWarehouseId!.Value,
                FromLocationId = transaction.FromLocationId!.Value
            }).ToArray();

        return Result<OutboundTransactionResultDto>.Success(
            new OutboundTransactionResultDto
            {
                ReferenceDocument = referenceDocument,
                PerformedBy = performedBy,
                IssuedAt = issuedAt,
                Items = items
            }, 201);
    }
}

public sealed class CreateOutboundTransactionCommandValidator
    : AbstractValidator<CreateOutboundTransactionCommand>
{
    public CreateOutboundTransactionCommandValidator()
    {
        RuleFor(x => x.Dto.InstrumentIds)
            .NotNull().WithMessage("Danh sách nhạc cụ không được để trống")
            .NotEmpty().WithMessage("Phải chọn ít nhất một nhạc cụ để xuất kho")
            .Must(ids => ids is not null && ids.All(id => id > 0))
            .WithMessage("ID nhạc cụ không hợp lệ")
            .Must(ids => ids is not null && ids.Distinct().Count() == ids.Count)
            .WithMessage("Danh sách nhạc cụ không được chứa ID trùng lặp");

        RuleFor(x => x.Dto.ReferenceDocument)
            .NotEmpty().WithMessage("Số chứng từ xuất kho không được để trống")
            .MaximumLength(100).WithMessage("Số chứng từ không được vượt quá 100 ký tự");

        RuleFor(x => x.Dto.Remarks)
            .MaximumLength(1000).WithMessage("Ghi chú không được vượt quá 1000 ký tự");
    }
}
