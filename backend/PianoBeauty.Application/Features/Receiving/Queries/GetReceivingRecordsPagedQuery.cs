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

    public async Task<Result<PagedResult<ReceivingRecordSummaryDto>>> Handle(
        GetReceivingRecordsPagedQuery request,
        CancellationToken cancellationToken = default)
    {
        var page = request.Page < 1 ? 1 : request.Page;
        var pageSize = request.PageSize < 1 ? 20 : request.PageSize > 100 ? 100 : request.PageSize;

        var total = await _receivingRecords.CountAsync(
            request.SupplierId, null, request.Status, request.Search, cancellationToken);

        var records = await _receivingRecords.GetAllAsync(
            request.SupplierId,
            null,
            request.Status,
            request.Search,
            page,
            pageSize,
            cancellationToken);

        var dtos = records
            .Select(r => new ReceivingRecordSummaryDto
        {
            ReceivingRecordId = r.ReceivingRecordId,
            ReceivingCode = r.ReceivingCode,
            SupplierId = r.SupplierId,
            BatchId = r.BatchId,
            BatchCode = r.Batch?.BatchCode,
            InvoiceNo = r.InvoiceNo,
            ContractNo = r.ContractNo,
            ParentBatchId = r.Batch?.ParentBatchId,
            ParentBatchCode = r.Batch?.ParentBatch?.BatchCode,
            Status = (r.Status == "Completed" && r.Batch?.Status == "WaitingSupplemental") ? "WaitingSupplemental" : r.Status,
            Notes = r.Notes,
            CreatedBy = r.CreatedBy,
            ReceivedDate = r.ReceivedDate,
            CreatedAt = r.CreatedAt
        })
            .ToList();

        return Result<PagedResult<ReceivingRecordSummaryDto>>.Success(
            new PagedResult<ReceivingRecordSummaryDto>(dtos, total, page, pageSize));
    }
}
