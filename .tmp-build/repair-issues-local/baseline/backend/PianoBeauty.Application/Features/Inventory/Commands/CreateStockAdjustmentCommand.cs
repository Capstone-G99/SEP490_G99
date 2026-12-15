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
/// Opens a one-off stock adjustment for review (FE6.4 / UC-62, UC-63, UC-64).
/// Creating the header has <b>no</b> stock side effect: the
/// <c>InventoryTransaction</c> is appended only when a manager approves it
/// (see <c>ApproveStockAdjustmentCommand</c>).
/// </summary>
public record CreateStockAdjustmentCommand(CreateStockAdjustmentDto Dto)
    : IRequest<Result<StockAdjustmentDto>>;

public class CreateStockAdjustmentCommandHandler
    : IRequestHandler<CreateStockAdjustmentCommand, Result<StockAdjustmentDto>>
{
    /// <summary>Statuses a new adjustment may still be filed against.</summary>
    private static readonly string[] BlockedStatuses = { "Sold", "Scrapped", "Dispatching" };

    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public CreateStockAdjustmentCommandHandler(IUnitOfWork uow, ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    /// <summary>
    /// Tạo phiếu điều chỉnh tồn kho ngoài kiểm kê theo UC-62 / UC-63 / UC-64
    /// trong specs/features.md và <c>POST /api/v1/inventory/adjustments</c>
    /// (specs/api-contracts.md §8.13).
    ///   - Rule: người gọi phải đăng nhập → 401.
    ///   - Rule: instrument phải tồn tại → 404.
    ///   - Rule: instrument đã <c>Sold</c> / <c>Scrapped</c> (terminal) → 409.
    ///   - Rule: <c>AdjustmentType</c> phải là <c>Damaged</c> hoặc <c>Lost</c> → 400.
    ///   - Rule: <c>Quantity</c> phải bằng 1 (log giao dịch không có cột số lượng) → 400.
    ///   - Rule: <c>Reason</c> bắt buộc → 400.
    ///   - Rule: instrument đang có phiếu <c>Pending</c> chưa xử lý → 409, tránh
    ///     hai phiếu chờ duyệt trùng một nhạc cụ.
    ///   - Side-effect: sinh mã <c>AdjustmentCode</c> dạng <c>ADJ-yyyyMMdd-NNNN</c> server-side
    ///     (NNNN = số phiếu đã có trong ngày UTC + 1), giống <c>RCV-</c> của Receiving.
    ///   - Không ghi <see cref="InventoryTransaction"/> và không đổi
    ///     <c>Instrument.Status</c> — chờ bước duyệt.
    /// Trả 201 khi thành công, 400/401/404/409 khi vi phạm rule.
    /// </summary>
    public async Task<Result<StockAdjustmentDto>> Handle(
        CreateStockAdjustmentCommand request,
        CancellationToken cancellationToken = default)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.UserId is null)
        {
            return Result<StockAdjustmentDto>.Failure("Chưa đăng nhập", 401);
        }

        var instrument = await _uow.Instruments.GetByIdAsync(request.Dto.InstrumentId);
        if (instrument is null)
        {
            return Result<StockAdjustmentDto>.Failure("Không tìm thấy nhạc cụ", 404);
        }

        if (BlockedStatuses.Contains(instrument.Status))
        {
            return Result<StockAdjustmentDto>.Failure(
                $"Không thể tạo phiếu điều chỉnh cho nhạc cụ ở trạng thái '{instrument.Status}'", 409);
        }

        var adjustmentType = request.Dto.AdjustmentType?.Trim();
        if (!string.Equals(adjustmentType, "Damaged", StringComparison.Ordinal) &&
            !string.Equals(adjustmentType, "Lost", StringComparison.Ordinal))
        {
            return Result<StockAdjustmentDto>.Failure(
                "Loại điều chỉnh phải là Damaged hoặc Lost", 400);
        }

        if (request.Dto.Quantity != 1)
        {
            return Result<StockAdjustmentDto>.Failure(
                "Số lượng điều chỉnh phải bằng 1", 400);
        }

        var reason = request.Dto.Reason?.Trim();
        if (string.IsNullOrWhiteSpace(reason))
        {
            return Result<StockAdjustmentDto>.Failure(
                "Lý do điều chỉnh không được để trống", 400);
        }

        if (await _uow.StockAdjustments.HasPendingAsync(
                request.Dto.InstrumentId, cancellationToken))
        {
            return Result<StockAdjustmentDto>.Failure(
                "Nhạc cụ đang có phiếu điều chỉnh chờ duyệt", 409);
        }

        // No explicit transaction is opened here, so the per-day code counter read
        // is safe outside the execution strategy (same pattern as Receiving).
        var created = await _uow.StockAdjustments.AddAsync(await BuildWithCodeAsync(
            request.Dto.InstrumentId,
            adjustmentType!,
            reason!,
            _currentUser.UserId.Value,
            cancellationToken), cancellationToken);

        return Result<StockAdjustmentDto>.Success(new StockAdjustmentDto
        {
            StockAdjustmentId = created.StockAdjustmentId,
            AdjustmentCode = created.AdjustmentCode,
            InstrumentId = created.InstrumentId,
            InstrumentInventoryNumber = instrument.InventoryNumber,
            AdjustmentType = created.AdjustmentType,
            Quantity = created.Quantity,
            Reason = created.Reason,
            Status = created.Status,
            CreatedBy = created.CreatedBy,
            CreatedAt = created.CreatedAt,
            UpdatedAt = created.UpdatedAt,
            ReviewedBy = created.ReviewedBy,
            ReviewedAt = created.ReviewedAt,
            RejectionReason = created.RejectionReason,
            ReferenceTransactionId = created.ReferenceTransactionId
        }, 201);
    }

    private async Task<StockAdjustment> BuildWithCodeAsync(
        long instrumentId,
        string adjustmentType,
        string reason,
        long createdBy,
        CancellationToken cancellationToken)
    {
        var now = DateTime.UtcNow;
        var todayCount = await _uow.StockAdjustments.CountForDateAsync(
            DateOnly.FromDateTime(now), cancellationToken);

        return new StockAdjustment
        {
            AdjustmentCode = $"ADJ-{now:yyyyMMdd}-{todayCount + 1:D4}",
            InstrumentId = instrumentId,
            AdjustmentType = adjustmentType,
            Quantity = 1,
            Reason = reason,
            Status = "Pending",
            CreatedBy = createdBy,
            CreatedAt = now,
            UpdatedAt = now
        };
    }
}

public class CreateStockAdjustmentCommandValidator : AbstractValidator<CreateStockAdjustmentCommand>
{
    public CreateStockAdjustmentCommandValidator()
    {
        RuleFor(x => x.Dto.InstrumentId)
            .GreaterThan(0).WithMessage("ID nhạc cụ không hợp lệ");

        RuleFor(x => x.Dto.AdjustmentType)
            .NotEmpty().WithMessage("Loại điều chỉnh không được để trống")
            .Must(t => string.Equals(t, "Damaged", StringComparison.Ordinal)
                    || string.Equals(t, "Lost", StringComparison.Ordinal))
            .WithMessage("Loại điều chỉnh phải là Damaged hoặc Lost");

        RuleFor(x => x.Dto.Quantity)
            .Equal(1).WithMessage("Số lượng điều chỉnh phải bằng 1");

        RuleFor(x => x.Dto.Reason)
            .NotEmpty().WithMessage("Lý do điều chỉnh không được để trống")
            .MaximumLength(1000).WithMessage("Lý do điều chỉnh không được vượt quá 1000 ký tự");
    }
}
