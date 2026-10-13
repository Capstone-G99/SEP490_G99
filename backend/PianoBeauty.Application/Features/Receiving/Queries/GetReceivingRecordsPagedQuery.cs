using System;
using System.Threading;
using System.Threading.Tasks;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;

namespace PianoBeauty.Application.Features.Receiving.Queries;

/// <summary>
/// Paged, filterable list of receiving records for the grid screen (FE6.1).
/// Filters: supplier, warehouse, status, and a free-text search over
/// <c>ReceivingCode</c> / <c>SupplierName</c>.
/// </summary>
public record GetReceivingRecordsPagedQuery(
    long? SupplierId = null,
    long? WarehouseId = null,
    string? Status = null,
    string? Search = null,
    int Page = 1,
    int PageSize = 20) : IRequest<Result<PagedResult<ReceivingRecordSummaryDto>>>;

public class GetReceivingRecordsPagedQueryHandler
    : IRequestHandler<GetReceivingRecordsPagedQuery, Result<PagedResult<ReceivingRecordSummaryDto>>>
{
    private readonly IReceivingRecordRepository _receivingRecords;

    public GetReceivingRecordsPagedQueryHandler(IReceivingRecordRepository receivingRecords)
    {
        _receivingRecords = receivingRecords;
    }

    /// <summary>
    /// Trả về danh sách phiếu nhập có phân trang cho màn hình danh sách (FE6.1 / UC-56).
    ///   - Filter: <c>SupplierId</c>, <c>WarehouseId</c>, <c>Status</c>
    ///     (<c>Draft</c> · <c>Completed</c> · <c>Discrepancy</c> · <c>Cancelled</c>),
    ///     và <c>Search</c> khớp <c>ReceivingCode</c> hoặc <c>SupplierName</c>.
    ///   - Rule: <c>Page</c> &lt; 1 → mặc định 1; <c>PageSize</c> &lt; 1 → 20,
    ///     &gt; 100 → bị clamp về 100 (chống abuse).
    ///   - Sort: <c>ReceivedDate</c> giảm dần, tie-break bằng <c>ReceivingRecordId</c> giảm dần.
    ///   - Dùng <c>CountAsync</c> riêng để tính <c>Total</c> mà không load toàn bảng
    ///     (xem <c>AGENT.md</c> §4.2).
    ///   - DTO là dạng tóm tắt: không kèm danh sách dòng nhạc cụ / inspection
    ///     (tránh N+1 cho màn hình grid); chi tiết dùng <c>GetReceivingRecordByIdQuery</c>.
    /// Trả 200 với <c>PagedResult</c>; 400 nếu page/pageSize không hợp lệ sau clamp.
    /// </summary>
    public async Task<Result<PagedResult<ReceivingRecordSummaryDto>>> Handle(
        GetReceivingRecordsPagedQuery request,
        CancellationToken cancellationToken = default)
    {
        var page = request.Page < 1 ? 1 : request.Page;
        var pageSize = request.PageSize < 1 ? 20 : request.PageSize > 100 ? 100 : request.PageSize;

        var total = await _receivingRecords.CountAsync(
            request.SupplierId, request.WarehouseId, request.Status, request.Search, cancellationToken);

        var records = await _receivingRecords.GetAllAsync(
            request.SupplierId,
            request.WarehouseId,
            request.Status,
            request.Search,
            page,
            pageSize,
            cancellationToken);

        var dtos = records.Select(r =>
        {
            var used = r.Instruments?
                .Where(i => string.Equals(i.Condition, "Used", StringComparison.OrdinalIgnoreCase)
                         || string.Equals(i.Condition, "Old", StringComparison.OrdinalIgnoreCase)
                         || string.Equals(i.Condition, "Cũ", StringComparison.OrdinalIgnoreCase))
                .ToList();

            var totalUsed = used?.Count ?? 0;
            var assessedUsed = used?.Count(i => i.RepairAssessmentStatus is "Repairable" or "Unrepairable") ?? 0;
            string? overallStatus = null;
            if (totalUsed > 0)
            {
                if (assessedUsed == totalUsed)
                    overallStatus = "Completed";
                else if (assessedUsed > 0)
                    overallStatus = "InProgress";
                else
                    overallStatus = "Pending";
            }

            return new ReceivingRecordSummaryDto
            {
                ReceivingRecordId = r.ReceivingRecordId,
                ReceivingCode = r.ReceivingCode,
                SupplierId = r.SupplierId,
                BatchId = r.BatchId,
                BatchCode = r.Batch?.BatchCode,
                ParentBatchId = r.Batch?.ParentBatchId,
                ParentBatchCode = r.Batch?.ParentBatch?.BatchCode,
                WarehouseId = r.WarehouseId,
                Status = r.Status,
                Notes = r.Notes,
                CreatedBy = r.CreatedBy,
                RepairTechnicianId = r.RepairTechnicianId,
                ReceivedDate = r.ReceivedDate,
                CreatedAt = r.CreatedAt,
                TotalUsedInstruments = totalUsed,
                AssessedUsedInstruments = assessedUsed,
                RepairAssessmentOverallStatus = overallStatus
            };
        }).ToList();

        return Result<PagedResult<ReceivingRecordSummaryDto>>.Success(
            new PagedResult<ReceivingRecordSummaryDto>(dtos, total, page, pageSize));
    }
}
