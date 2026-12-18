using System.Threading;
using System.Threading.Tasks;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.Inventory.Queries;

/// <summary>
/// Full detail of a single stock adjustment (FE6.5 / UC-65), including the
/// instrument inventory number, the creator, the reviewer and the transaction
/// appended on approval.
/// </summary>
public record GetStockAdjustmentByIdQuery(long StockAdjustmentId)
    : IRequest<Result<StockAdjustmentDto>>;

public class GetStockAdjustmentByIdQueryHandler
    : IRequestHandler<GetStockAdjustmentByIdQuery, Result<StockAdjustmentDto>>
{
    private readonly IUnitOfWork _uow;

    public GetStockAdjustmentByIdQueryHandler(IUnitOfWork uow)
    {
        _uow = uow;
    }

    /// <summary>
    /// Trả về chi tiết một phiếu điều chỉnh tồn kho (UC-65 trong specs/features.md FE6.5).
    ///   - Rule: load kèm <c>Instrument</c>, <c>CreatedByUser</c>, <c>ReviewedByUser</c>
    ///     và <c>ReferenceTransaction</c> (dòng log giao dịch sinh ra khi duyệt) qua
    ///     một truy vấn <c>Include</c> — tránh N+1.
    ///   - Rule: <c>ReferenceTransactionId</c> chỉ có giá trị khi
    ///     <c>Status = Approved</c>; phiếu <c>Pending</c> hoặc <c>Rejected</c> trả
    ///     <c>null</c> vì chưa ghi log giao dịch (append-only, AGENT.md §4).
    /// Trả 200 với DTO chi tiết, 404 nếu không tìm thấy phiếu.
    /// </summary>
    public async Task<Result<StockAdjustmentDto>> Handle(
        GetStockAdjustmentByIdQuery request,
        CancellationToken cancellationToken = default)
    {
        var adjustment = await _uow.StockAdjustments.GetByIdWithDetailsAsync(
            request.StockAdjustmentId, cancellationToken);

        if (adjustment is null)
        {
            return Result<StockAdjustmentDto>.Failure(
                "Không tìm thấy phiếu điều chỉnh", 404);
        }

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
        });
    }
}
