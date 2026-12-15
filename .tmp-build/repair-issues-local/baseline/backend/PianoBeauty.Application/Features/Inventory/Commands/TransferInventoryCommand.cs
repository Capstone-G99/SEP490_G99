using System;
using System.Threading;
using System.Threading.Tasks;
using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Inventory.Commands;

/// <summary>
/// Moves a single instrument to another warehouse location (FE2.2 / UC-16)
/// and appends the paired <c>TransferOut</c> + <c>TransferIn</c>
/// <see cref="InventoryTransaction"/> rows described in
/// <c>specs/api-contracts.md</c> §4.5.
/// </summary>
public record TransferInventoryCommand(TransferInventoryDto Dto)
    : IRequest<Result<TransferInventoryResultDto>>;

public class TransferInventoryCommandHandler
    : IRequestHandler<TransferInventoryCommand, Result<TransferInventoryResultDto>>
{
    /// <summary>
    /// Instrument statuses that can no longer be moved: both are terminal
    /// (see <c>specs/domains.md</c> §3 lifecycle).
    /// </summary>
    private static readonly string[] BlockedStatuses = { "Sold", "Scrapped", "Dispatching" };

    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public TransferInventoryCommandHandler(IUnitOfWork uow, ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    /// <summary>
    /// Thực hiện chuyển vị trí kho cho 1 nhạc cụ theo UC-16 trong specs/features.md
    /// và <c>POST /api/v1/inventory/transfer</c> (specs/api-contracts.md §4.5).
    ///   - Rule: người gọi phải đăng nhập → 401.
    ///   - Rule: instrument phải tồn tại → 404.
    ///   - Rule: instrument đã <c>Sold</c>, <c>Scrapped</c> hoặc <c>Dispatching</c>
    ///     → 409, không cho chuyển.
    ///   - Rule: vị trí đích phải tồn tại → 404; phải <c>IsActive</c>, thuộc loại
    ///     <c>INSTRUMENT</c> và chưa chứa đàn khác → 409.
    ///   - Rule: vị trí đích phải khác vị trí hiện tại → 400.
    ///   - Side-effect: trong <b>một</b> DB transaction, tạo 2 dòng
    ///     <see cref="InventoryTransaction"/> append-only (AGENT.md §4) —
    ///     <c>TransferOut</c> (FromWarehouse/FromLocation = vị trí cũ) và
    ///     <c>TransferIn</c> (ToWarehouse/ToLocation = vị trí mới) — rồi cập nhật
    ///     <c>Instrument.WarehouseId</c> / <c>LocationId</c> sang kho của vị trí đích.
    ///   - Side-effect: <c>Instrument.UpdatedAt</c> được chạm.
    ///   - Bất kỳ lỗi nào trong transaction → rollback, instrument giữ nguyên vị trí cũ.
    /// Trả 201 khi thành công, 400/401/404/409 khi vi phạm rule.
    /// </summary>
    public async Task<Result<TransferInventoryResultDto>> Handle(
        TransferInventoryCommand request,
        CancellationToken cancellationToken = default)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.UserId is null)
        {
            return Result<TransferInventoryResultDto>.Failure("Chưa đăng nhập", 401);
        }

        var instrument = await _uow.Instruments.GetByIdAsync(request.Dto.InstrumentId);
        if (instrument is null)
        {
            return Result<TransferInventoryResultDto>.Failure(
                "Không tìm thấy nhạc cụ", 404);
        }

        if (BlockedStatuses.Contains(instrument.Status))
        {
            return Result<TransferInventoryResultDto>.Failure(
                $"Không thể chuyển nhạc cụ đang ở trạng thái '{instrument.Status}'", 409);
        }

        var moveToShowroom = request.Dto.ToLocationId == 0;
        WarehouseLocation? targetLocation;
        if (moveToShowroom)
        {
            targetLocation = await _uow.WarehouseLocations.GetByCodeAsync("SHOWROOM");
            if (targetLocation is null)
            {
                targetLocation = await _uow.WarehouseLocations.AddAsync(new WarehouseLocation
                {
                    LocationCode = "SHOWROOM",
                    LocationName = "Showroom",
                    LocationType = "INSTRUMENT",
                    Zone = "Showroom",
                    Description = "Khu vực trưng bày Showroom dùng chung",
                    IsActive = true
                });
            }
            request.Dto.ToLocationId = targetLocation.LocationId;
        }
        else
        {
            targetLocation = await _uow.WarehouseLocations.GetByIdAsync(request.Dto.ToLocationId);
        }

        if (instrument.LocationId == request.Dto.ToLocationId)
        {
            return Result<TransferInventoryResultDto>.Failure(
                "Nhạc cụ đã ở vị trí đích", 400);
        }

        if (targetLocation is null)
        {
            return Result<TransferInventoryResultDto>.Failure(
                "Không tìm thấy vị trí kho đích", 404);
        }

        if (!targetLocation.IsActive)
        {
            return Result<TransferInventoryResultDto>.Failure(
                "Vị trí kho đích đã ngừng hoạt động", 409);
        }

        if (!string.Equals(
                targetLocation.LocationType,
                "INSTRUMENT",
                StringComparison.OrdinalIgnoreCase))
        {
            return Result<TransferInventoryResultDto>.Failure(
                "Vị trí kho đích không dành cho nhạc cụ", 409);
        }

        var fromLocationId = instrument.LocationId;
        var now = DateTime.UtcNow;
        var performedBy = _currentUser.UserId.Value;
        var notes = request.Dto.Notes?.Trim();

        InventoryTransaction? transferOut = null;
        InventoryTransaction? transferIn = null;
        var targetOccupied = false;
        string? targetConflictError = null;
        var targetMissingAfterLock = false;

        // The provider runs with EnableRetryOnFailure (AGENT.md §4), so both writes
        // and the Instrument update must live inside the execution-strategy
        // callback — see IUnitOfWork.ExecuteInTransactionAsync.
        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            // Serialize transfers that compete for the same destination. Without
            // this row lock, two transactions could both observe an empty cell
            // before either instrument update becomes visible to the other.
            var lockedTarget = await _uow.WarehouseLocations.GetByIdForUpdateAsync(
                targetLocation.LocationId,
                ct);
            if (lockedTarget is null)
            {
                targetMissingAfterLock = true;
                return;
            }

            if (!lockedTarget.IsActive)
            {
                targetConflictError = "Vị trí kho đích đã ngừng hoạt động";
                return;
            }

            if (!string.Equals(
                    lockedTarget.LocationType,
                    "INSTRUMENT",
                    StringComparison.OrdinalIgnoreCase))
            {
                targetConflictError = "Vị trí kho đích không dành cho nhạc cụ";
                return;
            }

            var holds = await _uow.WarehouseLocations.GetInstrumentHoldsAsync(ct);
            if (holds?.Values.Any(hold => hold.InstrumentId == instrument.InstrumentId) == true)
            {
                targetConflictError = "Đàn đang có ô giữ chỗ cho quy trình sửa chữa, soạn hàng hoặc xếp lại kho.";
                return;
            }

            if (!moveToShowroom)
            {
                var occupiedLocationIds = await _uow.Instruments.GetOccupiedLocationIdsAsync(
                    new[] { targetLocation.LocationId },
                    instrument.InstrumentId,
                    ct);
                var options = await _uow.WarehouseLocations.GetWithCountAsync();
                if (occupiedLocationIds.Contains(targetLocation.LocationId)
                    || options?.Any(o => o.Location.LocationId == targetLocation.LocationId && o.InstrumentCount > 0) == true)
                {
                    targetOccupied = true;
                    return;
                }
            }

            transferOut = await _uow.InventoryTransactions.AddAsync(new InventoryTransaction
            {
                InstrumentId = instrument.InstrumentId,
                TransactionType = "TransferOut",
                FromLocationId = fromLocationId,
                ToLocationId = null,
                ReferenceType = "InventoryTransfer",
                ReferenceId = null,
                PerformedBy = performedBy,
                TransactionDate = now,
                Notes = notes ?? $"Transfer out from location {fromLocationId}"
            }, ct);

            transferIn = await _uow.InventoryTransactions.AddAsync(new InventoryTransaction
            {
                InstrumentId = instrument.InstrumentId,
                TransactionType = "TransferIn",
                FromLocationId = null,
                ToLocationId = targetLocation.LocationId,
                ReferenceType = "InventoryTransfer",
                ReferenceId = null,
                PerformedBy = performedBy,
                TransactionDate = now,
                Notes = notes ?? $"Transfer in to location {targetLocation.LocationCode}"
            }, ct);

            instrument.LocationId = targetLocation.LocationId;
            if (instrument.Status == "PendingDisposalTransfer")
            {
                instrument.Condition = "Unrepairable";
                instrument.Status = "PendingDisposal";
            }
            instrument.UpdatedAt = now;
            await _uow.Instruments.UpdateAsync(instrument, ct);
        }, cancellationToken);

        if (targetMissingAfterLock)
        {
            return Result<TransferInventoryResultDto>.Failure(
                "Không tìm thấy vị trí kho đích", 404);
        }

        if (targetConflictError is not null)
        {
            return Result<TransferInventoryResultDto>.Failure(targetConflictError, 409);
        }

        if (targetOccupied)
        {
            return Result<TransferInventoryResultDto>.Failure(
                "Vị trí kho đích đang có đàn", 409);
        }

        return Result<TransferInventoryResultDto>.Success(new TransferInventoryResultDto
        {
            InstrumentId = instrument.InstrumentId,
            InventoryNumber = instrument.InventoryNumber,
            FromLocationId = fromLocationId,
            ToLocationId = targetLocation.LocationId,
            TransferOutTransactionId = transferOut!.InventoryTransactionId,
            TransferInTransactionId = transferIn!.InventoryTransactionId,
            TransferredAt = now
        }, 201);
    }
}

public class TransferInventoryCommandValidator : AbstractValidator<TransferInventoryCommand>
{
    public TransferInventoryCommandValidator()
    {
        RuleFor(x => x.Dto.InstrumentId)
            .GreaterThan(0).WithMessage("ID nhạc cụ không hợp lệ");

        RuleFor(x => x.Dto.ToLocationId)
            .GreaterThanOrEqualTo(0).WithMessage("ID vị trí kho đích không hợp lệ");

        RuleFor(x => x.Dto.Notes)
            .MaximumLength(1000).WithMessage("Ghi chú không được vượt quá 1000 ký tự");
    }
}
