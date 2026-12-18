using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Inventory.Services;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Inventory.Commands;

/// <summary>Applies an unchanged UC-16B preview inside one database transaction.</summary>
public sealed record ApplySmartArrangementCommand(ApplySmartArrangementDto Dto)
    : IRequest<Result<ApplySmartArrangementResultDto>>;

public sealed class ApplySmartArrangementCommandHandler
    : IRequestHandler<ApplySmartArrangementCommand, Result<ApplySmartArrangementResultDto>>
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public ApplySmartArrangementCommandHandler(IUnitOfWork uow, ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    /// <summary>
    /// Locks all active instrument cells, rebuilds the proposal, and rejects a
    /// stale plan before mutation. On success it updates Zone/Aisle metadata and
    /// records paired TransferOut/TransferIn rows for every proposed move.
    /// </summary>
    public async Task<Result<ApplySmartArrangementResultDto>> Handle(
        ApplySmartArrangementCommand request,
        CancellationToken cancellationToken)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.UserId is null)
        {
            return Result<ApplySmartArrangementResultDto>.Failure("Chưa đăng nhập", 401);
        }

        Result<ApplySmartArrangementResultDto>? outcome = null;
        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            var locations = await _uow.WarehouseLocations.GetActiveInstrumentLocationsForUpdateAsync(ct);
            var instruments = await _uow.Instruments.GetAllAsync();
            var holds = await _uow.WarehouseLocations.GetInstrumentHoldsAsync(ct);
            var preview = SmartWarehouseArrangementPlanner.Build(
                locations
                    .Where(location => holds?.ContainsKey(location.LocationId) != true)
                    .ToList(), instruments);

            if (!string.Equals(preview.PlanId, request.Dto.PlanId.Trim(), StringComparison.Ordinal))
            {
                outcome = Result<ApplySmartArrangementResultDto>.Failure(
                    "Đề xuất đã cũ vì dữ liệu kho vừa thay đổi. Vui lòng xem trước lại.", 409);
                return;
            }

            var locationById = locations.ToDictionary(location => location.LocationId);
            foreach (var update in preview.LocationUpdates)
            {
                var location = locationById[update.LocationId];
                location.Zone = update.ToZone;
                location.Aisle = update.ToAisle;
            }

            var instrumentById = instruments.ToDictionary(instrument => instrument.InstrumentId);
            var now = DateTime.UtcNow;
            foreach (var move in preview.Moves)
            {
                var instrument = instrumentById[move.InstrumentId];
                instrument.LocationId = move.ToLocationId;
                instrument.UpdatedAt = now;

                var notes = $"Smart warehouse arrangement: {move.FromLocationCode} -> {move.ToLocationCode}";
                await _uow.InventoryTransactions.AddAsync(new InventoryTransaction
                {
                    InstrumentId = instrument.InstrumentId,
                    TransactionType = "TransferOut",
                    FromLocationId = move.FromLocationId,
                    ToLocationId = null,
                    ReferenceType = "SmartInventoryArrangement",
                    PerformedBy = _currentUser.UserId.Value,
                    TransactionDate = now,
                    Notes = notes
                }, ct);
                await _uow.InventoryTransactions.AddAsync(new InventoryTransaction
                {
                    InstrumentId = instrument.InstrumentId,
                    TransactionType = "TransferIn",
                    FromLocationId = null,
                    ToLocationId = move.ToLocationId,
                    ReferenceType = "SmartInventoryArrangement",
                    PerformedBy = _currentUser.UserId.Value,
                    TransactionDate = now,
                    Notes = notes
                }, ct);
            }

            await _uow.SaveChangesAsync(ct);
            outcome = Result<ApplySmartArrangementResultDto>.Success(new ApplySmartArrangementResultDto
            {
                PlanId = preview.PlanId,
                AppliedAt = now,
                MovedInstrumentCount = preview.MoveCount,
                UpdatedLocationCount = preview.LocationUpdateCount
            });
        }, cancellationToken);

        return outcome ?? Result<ApplySmartArrangementResultDto>.Failure(
            "Không thể áp dụng đề xuất sắp xếp kho", 500);
    }
}

public sealed class ApplySmartArrangementCommandValidator : AbstractValidator<ApplySmartArrangementCommand>
{
    public ApplySmartArrangementCommandValidator()
    {
        RuleFor(command => command.Dto.PlanId)
            .NotEmpty().WithMessage("PlanId là bắt buộc")
            .Length(64).WithMessage("PlanId không hợp lệ");
    }
}
