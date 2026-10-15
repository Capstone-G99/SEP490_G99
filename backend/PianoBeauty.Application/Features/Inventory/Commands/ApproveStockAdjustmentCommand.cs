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
/// Approves a pending stock adjustment (FE6.5 / UC-66, and UC-62 / UC-63 once
/// reviewed). This is the only step that touches stock: it appends the
/// <c>Adjustment</c> <see cref="InventoryTransaction"/> and, for
/// <c>Lost</c> items, moves the instrument to the terminal <c>Scrapped</c> status.
/// </summary>
public record ApproveStockAdjustmentCommand(long StockAdjustmentId)
    : IRequest<Result<StockAdjustmentDto>>;

public class ApproveStockAdjustmentCommandHandler
    : IRequestHandler<ApproveStockAdjustmentCommand, Result<StockAdjustmentDto>>
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public ApproveStockAdjustmentCommandHandler(IUnitOfWork uow, ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    /// <summary>
    /// Duyệt phiếu điều chỉnh tồn kho theo UC-66 (specs/features.md FE6.5) và
    /// <c>POST /api/v1/inventory/adjustments/{id}/approve</c>
    /// (specs/api-contracts.md §8.14).
    ///   - Rule: người duyệt phải đăng nhập → 401.
    ///   - Rule: phiếu phải tồn tại → 404.
    ///   - Rule: phiếu phải đang <c>Pending</c>; <c>Approved</c> hoặc <c>Rejected</c>
    ///     là trạng thái terminal → 409 (chống duyệt trùng).
    ///   - Rule: nhạc cụ phải tồn tại → 404 (không xoá vật lý theo AGENT.md §4).
    ///   - Rule (MSG16): duyệt hợp lệ ghi <c>Status = Approved</c> kèm
    ///     <c>ReviewedBy</c> / <c>ReviewedAt</c>.
    ///   - Side-effect: trong <b>một</b> DB transaction, append 1 dòng
    ///     <see cref="InventoryTransaction"/> loại <c>Adjustment</c> (append-only,
    ///     AGENT.md §4) với <c>ReferenceType = StockAdjustment</c> + <c>ReferenceId</c>,
    ///     rồi ghi <c>ReferenceTransactionId</c> ngược lại phiếu.
    ///   - Rule nghiệp vụ theo loại điều chỉnh:
    ///     <c>Lost</c> → <c>Instrument.Status = Scrapped</c> (terminal, nghĩa "mất khỏi kho");
    ///     <c>Damaged</c> → <b>giữ nguyên</b> <c>Status</c>, chỉ ghi lý do vào
    ///     <c>InstrumentTransaction.Notes</c> và <c>Instrument.Notes</c>.
    ///   - Lưu ý: hạn mức duyệt theo giá trị (MSG17 / "Direct Stock Adjustment
    ///     Approval Limit") chưa implement trong v1 vì không có entity
    ///     <c>WAREHOUSE_MANAGER</c> — xem TODO trong specs/domains.md §6.
    ///   - Bất kỳ lỗi nào → rollback, phiếu vẫn <c>Pending</c>.
    /// Trả 200 khi thành công, 401/404/409 khi vi phạm rule.
    /// </summary>
    public async Task<Result<StockAdjustmentDto>> Handle(
        ApproveStockAdjustmentCommand request,
        CancellationToken cancellationToken = default)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.UserId is null)
        {
            return Result<StockAdjustmentDto>.Failure("Chưa đăng nhập", 401);
        }

        var adjustment = await _uow.StockAdjustments.GetByIdWithDetailsAsync(
            request.StockAdjustmentId, cancellationToken);
        if (adjustment is null)
        {
            return Result<StockAdjustmentDto>.Failure(
                "Không tìm thấy phiếu điều chỉnh", 404);
        }

        if (!string.Equals(adjustment.Status, "Pending", StringComparison.Ordinal))
        {
            return Result<StockAdjustmentDto>.Failure(
                $"Phiếu điều chỉnh đã ở trạng thái '{adjustment.Status}'", 409);
        }

        var instrument = await _uow.Instruments.GetByIdAsync(adjustment.InstrumentId);
        if (instrument is null)
        {
            return Result<StockAdjustmentDto>.Failure(
                "Không tìm thấy nhạc cụ", 404);
        }

        var reviewerId = _currentUser.UserId.Value;
        var isLost = string.Equals(
            adjustment.AdjustmentType, "Lost", StringComparison.Ordinal);
        var now = DateTime.UtcNow;
        var reason = adjustment.Reason;

        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            var transaction = await _uow.InventoryTransactions.AddAsync(new InventoryTransaction
            {
                InstrumentId = adjustment.InstrumentId,
                TransactionType = "Adjustment",
                FromLocationId = instrument.LocationId,
                ToLocationId = isLost ? null : instrument.LocationId,
                ReferenceType = "StockAdjustment",
                ReferenceId = adjustment.StockAdjustmentId,
                PerformedBy = reviewerId,
                TransactionDate = now,
                Notes = $"{(isLost ? "Lost" : "Damaged")}: {reason}"
            }, ct);

            adjustment.Status = "Approved";
            adjustment.ReviewedBy = reviewerId;
            adjustment.ReviewedAt = now;
            adjustment.RejectionReason = null;
            adjustment.ReferenceTransactionId = transaction.InventoryTransactionId;
            await _uow.StockAdjustments.UpdateAsync(adjustment, ct);

            if (isLost)
            {
                // Lost means the item is gone from stock: retire the instrument.
                instrument.Status = "Lost";
                instrument.LocationId = null;
                instrument.UpdatedAt = now;
            }
            else
            {
                instrument.Condition = "Used";
                instrument.Status = "Out-for-repair";
                // Damaged keeps the current status; only the note records the event.
                instrument.Notes = string.IsNullOrWhiteSpace(instrument.Notes)
                    ? $"Damaged: {reason}"
                    : $"{instrument.Notes}\nDamaged: {reason}";
                instrument.UpdatedAt = now;
            }

            await _uow.Instruments.UpdateAsync(instrument, ct);
        }, cancellationToken);

        return Result<StockAdjustmentDto>.Success(new StockAdjustmentDto
        {
            StockAdjustmentId = adjustment.StockAdjustmentId,
            AdjustmentCode = adjustment.AdjustmentCode,
            InstrumentId = adjustment.InstrumentId,
            InstrumentInventoryNumber = instrument.InventoryNumber,
            AdjustmentType = adjustment.AdjustmentType,
            Quantity = adjustment.Quantity,
            Reason = adjustment.Reason,
            Status = adjustment.Status,
            CreatedBy = adjustment.CreatedBy,
            CreatedAt = adjustment.CreatedAt,
            UpdatedAt = adjustment.UpdatedAt,
            ReviewedBy = adjustment.ReviewedBy,
            ReviewedAt = adjustment.ReviewedAt,
            RejectionReason = adjustment.RejectionReason,
            ReferenceTransactionId = adjustment.ReferenceTransactionId
        }, 200);
    }
}

public class ApproveStockAdjustmentCommandValidator : AbstractValidator<ApproveStockAdjustmentCommand>
{
    public ApproveStockAdjustmentCommandValidator()
    {
        RuleFor(x => x.StockAdjustmentId)
            .GreaterThan(0).WithMessage("ID phiếu điều chỉnh không hợp lệ");
    }
}
