using System;
using System.Threading;
using System.Threading.Tasks;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.Inventory.Queries;

/// <summary>
/// Paged, filterable list of stock adjustments for the discrepancy review grid
/// (FE6.5 / UC-65). Filters: instrument, adjustment type, status and a created-date
/// window.
/// </summary>
public record GetStockAdjustmentsPagedQuery(
    long? InstrumentId = null,
    string? AdjustmentType = null,
    string? Status = null,
    DateTime? From = null,
    DateTime? To = null,
    int Page = 1,
    int PageSize = 20) : IRequest<Result<PagedResult<StockAdjustmentSummaryDto>>>;

public class GetStockAdjustmentsPagedQueryHandler
    : IRequestHandler<GetStockAdjustmentsPagedQuery, Result<PagedResult<StockAdjustmentSummaryDto>>>
{
    private readonly IUnitOfWork _uow;

    public GetStockAdjustmentsPagedQueryHandler(IUnitOfWork uow)
    {
        _uow = uow;
    }

    /// <summary>
    /// Trả về danh sách phiếu điều chỉnh có phân trang cho màn hình đối chiếu
    /// sai lệch (UC-65 trong specs/features.md FE6.5).
    ///   - Filter: <c>InstrumentId</c>, <c>AdjustmentType</c> (<c>Damaged</c> · <c>Lost</c>),
    ///     <c>Status</c> (<c>Pending</c> · <c>Approved</c> · <c>Rejected</c>), và khoảng
    ///     thời gian <c>From</c> / <c>To</c> trên <c>CreatedAt</c> (so với <c>ReceivedDate</c>
    ///     của Receiving).
    ///   - Rule: <c>Page</c> &lt; 1 → 1; <c>PageSize</c> &lt; 1 → 20, &gt; 100 → clamp 100.
    ///   - Sort: <c>CreatedAt</c> giảm dần, tie-break bằng
    ///     <c>StockAdjustmentId</c> giảm dần.
    ///   - Dùng <c>CountAsync</c> riêng để tính <c>Total</c> mà không load toàn bảng.
    ///   - DTO dạng tóm tắt, không kèm navigation (tránh N+1 cho grid); chi tiết dùng
    ///     <c>GetStockAdjustmentByIdQuery</c>.
    /// Trả 200 với <c>PagedResult</c>.
    /// </summary>
    public async Task<Result<PagedResult<StockAdjustmentSummaryDto>>> Handle(
        GetStockAdjustmentsPagedQuery request,
        CancellationToken cancellationToken = default)
    {
        var page = request.Page < 1 ? 1 : request.Page;
        var pageSize = request.PageSize < 1 ? 20 : request.PageSize > 100 ? 100 : request.PageSize;

        var total = await _uow.StockAdjustments.CountAsync(
            request.InstrumentId,
            request.AdjustmentType,
            request.Status,
            request.From,
            request.To,
            cancellationToken);

        var items = await _uow.StockAdjustments.GetAllAsync(
            request.InstrumentId,
            request.AdjustmentType,
            request.Status,
            request.From,
            request.To,
            page,
            pageSize,
            cancellationToken);

        var dtos = items
            .Select(a => new StockAdjustmentSummaryDto
        {
            StockAdjustmentId = a.StockAdjustmentId,
            AdjustmentCode = a.AdjustmentCode,
            InstrumentId = a.InstrumentId,
            AdjustmentType = a.AdjustmentType,
            Quantity = a.Quantity,
            Reason = a.Reason,
            Status = a.Status,
            CreatedBy = a.CreatedBy,
            CreatedAt = a.CreatedAt,
            ReviewedBy = a.ReviewedBy,
            ReviewedAt = a.ReviewedAt
        })
            .ToList();

        return Result<PagedResult<StockAdjustmentSummaryDto>>.Success(
            new PagedResult<StockAdjustmentSummaryDto>(dtos, total, page, pageSize));
    }
}
