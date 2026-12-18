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
/// Rejects a pending stock adjustment (FE6.5 / UC-67). Rejection is a pure
/// status change: no <see cref="InventoryTransaction"/> is appended and the
/// instrument keeps its current status and location.
/// </summary>
public record RejectStockAdjustmentCommand(long StockAdjustmentId, RejectStockAdjustmentDto Dto)
    : IRequest<Result<StockAdjustmentDto>>;

public class RejectStockAdjustmentCommandHandler
    : IRequestHandler<RejectStockAdjustmentCommand, Result<StockAdjustmentDto>>
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public RejectStockAdjustmentCommandHandler(IUnitOfWork uow, ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    /// <summary>
    /// Từ chối phiếu điều chỉnh tồn kho theo UC-67 (specs/features.md FE6.5) và
    /// <c>POST /api/v1/inventory/adjustments/{id}/reject</c>
    /// (specs/api-contracts.md §8.14).
    ///   - Rule: người duyệt phải đăng nhập → 401.
    ///   - Rule: phiếu phải tồn tại → 404.
    ///   - Rule: phiếu phải đang <c>Pending</c>; <c>Approved</c> hoặc <c>Rejected</c>
    ///     là trạng thái terminal → 409 (không đổi ý sau khi đã xử lý).
    ///   - Rule: <c>RejectionReason</c> bắt buộc → 400 (validator chạy trước handler).
    ///   - Side-effect: <c>Status = Rejected</c> kèm <c>ReviewedBy</c> /
    ///     <c>ReviewedAt</c> / <c>RejectionReason</c>.
    ///   - Không ghi <see cref="InventoryTransaction"/> và không đụng
    ///     <c>Instrument</c> — tồn kho giữ nguyên (AGENT.md §4 append-only).
    /// Trả 200 khi thành công, 400/401/404/409 khi vi phạm rule.
    /// </summary>
    public async Task<Result<StockAdjustmentDto>> Handle(
        RejectStockAdjustmentCommand request,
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

        var now = DateTime.UtcNow;
        adjustment.Status = "Rejected";
        adjustment.ReviewedBy = _currentUser.UserId.Value;
        adjustment.ReviewedAt = now;
        adjustment.RejectionReason = request.Dto.RejectionReason?.Trim();
        adjustment.ReferenceTransactionId = null;
        await _uow.StockAdjustments.UpdateAsync(adjustment, cancellationToken);

        return Result<StockAdjustmentDto>.Success(new StockAdjustmentDto
        {
            StockAdjustmentId = adjustment.StockAdjustmentId,
            AdjustmentCode = adjustment.AdjustmentCode,
            InstrumentId = adjustment.InstrumentId,
            InstrumentInventoryNumber = adjustment.Instrument?.InventoryNumber,
            AdjustmentType = adjustment.AdjustmentType,
            Quantity = adjustment.Quantity,
            Reason = adjustment.Reason,
            Status = adjustment.Status,
            CreatedBy = adjustment.CreatedBy,
            CreatedByUsername = adjustment.CreatedByUser?.Username,
            CreatedAt = adjustment.CreatedAt,
            UpdatedAt = adjustment.UpdatedAt,
            ReviewedBy = adjustment.ReviewedBy,
            ReviewedByUsername = adjustment.ReviewedByUser?.Username,
            ReviewedAt = adjustment.ReviewedAt,
            RejectionReason = adjustment.RejectionReason,
            ReferenceTransactionId = adjustment.ReferenceTransactionId
        }, 200);
    }
}

public class RejectStockAdjustmentCommandValidator : AbstractValidator<RejectStockAdjustmentCommand>
{
    public RejectStockAdjustmentCommandValidator()
    {
        RuleFor(x => x.StockAdjustmentId)
            .GreaterThan(0).WithMessage("ID phiếu điều chỉnh không hợp lệ");

        RuleFor(x => x.Dto.RejectionReason)
            .NotEmpty().WithMessage("Lý do từ chối không được để trống")
            .MaximumLength(1000).WithMessage("Lý do từ chối không được vượt quá 1000 ký tự");
    }
}
