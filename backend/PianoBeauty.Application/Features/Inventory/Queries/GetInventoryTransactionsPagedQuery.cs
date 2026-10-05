using System;
using System.Threading;
using System.Threading.Tasks;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Inventory.Queries;

/// <summary>
/// Search the append-only movement log (specs/api-contracts.md §4.4, FE2.1
/// UC-11). Read-only: the transaction log is never updated or deleted
/// (<c>AGENT.md</c> §4), so this query has no write sibling.
/// </summary>
public record GetInventoryTransactionsPagedQuery(
    long? InstrumentId = null,
    string? TransactionType = null,
    DateTime? From = null,
    DateTime? To = null,
    long? WarehouseId = null,
    long? PerformedBy = null,
    int Page = 1,
    int PageSize = 20) : IRequest<Result<PagedResult<InventoryTransactionDto>>>;

public class GetInventoryTransactionsPagedQueryHandler
    : IRequestHandler<GetInventoryTransactionsPagedQuery, Result<PagedResult<InventoryTransactionDto>>>
{
    private readonly IInventoryTransactionRepository _transactions;

    public GetInventoryTransactionsPagedQueryHandler(IInventoryTransactionRepository transactions)
    {
        _transactions = transactions;
    }

    /// <summary>
    /// Trả về nhật ký giao dịch có phân trang cho màn hình tìm kiếm movement
    /// (UC-11 trong specs/features.md FE2.1, specs/api-contracts.md §4.4).
    ///   - Filter (AND): <c>InstrumentId</c>, <c>TransactionType</c> (so khớp
    ///     chuỗi, không whitelist để dòng lịch sử cũ vẫn tìm được),
    ///     khoảng thời gian <c>From</c> / <c>To</c> trên <c>TransactionDate</c>,
    ///     <c>WarehouseId</c> (khớp kho đầu hoặc kho đích), <c>PerformedBy</c>.
    ///   - Rule: <c>Page</c> &lt; 1 → 1; <c>PageSize</c> &lt; 1 → 20, &gt; 100 → clamp 100.
    ///   - Sort: <c>TransactionDate</c> giảm dần, tie-break bằng
    ///     <c>InventoryTransactionId</c> giảm dần để phân trang ổn định.
    ///   - <c>CountAsync</c> riêng để tính <c>Total</c> mà không nạp toàn bảng.
    ///   - DTO map kèm mã kho / mã vị trí / username để FE không phải join.
    /// Trả 200 với <c>PagedResult</c>; danh sách rỗng vẫn là 200 (không phải 404).
    /// </summary>
    /// <param name="request">Query chứa bộ lọc và thông tin phân trang đã clamp.</param>
    /// <param name="cancellationToken">Token hủy từ pipeline.</param>
    /// <returns>Result&lt;PagedResult&lt;InventoryTransactionDto&gt;&gt; với một trang giao dịch.</returns>
    public async Task<Result<PagedResult<InventoryTransactionDto>>> Handle(
        GetInventoryTransactionsPagedQuery request,
        CancellationToken cancellationToken = default)
    {
        var page = request.Page < 1 ? 1 : request.Page;
        var pageSize = request.PageSize < 1 ? 20 : request.PageSize > 100 ? 100 : request.PageSize;

        var total = await _transactions.CountAsync(
            request.InstrumentId,
            request.TransactionType,
            request.From,
            request.To,
            request.WarehouseId,
            request.PerformedBy,
            cancellationToken);

        var items = await _transactions.GetAllAsync(
            request.InstrumentId,
            request.TransactionType,
            request.From,
            request.To,
            request.WarehouseId,
            request.PerformedBy,
            page,
            pageSize,
            cancellationToken);

        var dtos = items.Select(Map).ToList();

        return Result<PagedResult<InventoryTransactionDto>>.Success(
            new PagedResult<InventoryTransactionDto>(dtos, total, page, pageSize));
    }

    /// <summary>
    /// Chiếu một dòng nhật ký sang DTO, đọc navigation đã được
    /// <c>Include</c> sẵn. Navigation chưa nạp (unit test dựng entity trần) vẫn
    /// map được vì các thuộc tính text đều là nullable-safe.
    /// </summary>
    private static InventoryTransactionDto Map(InventoryTransaction transaction) => new()
    {
        InventoryTransactionId = transaction.InventoryTransactionId,
        InstrumentId = transaction.InstrumentId,
        InventoryNumber = transaction.Instrument?.InventoryNumber ?? string.Empty,
        TransactionType = transaction.TransactionType,
        FromWarehouseId = transaction.FromWarehouseId,
        FromWarehouseName = transaction.FromWarehouse?.WarehouseName,
        FromLocationId = transaction.FromLocationId,
        FromLocationCode = transaction.FromLocation?.LocationCode,
        ToWarehouseId = transaction.ToWarehouseId,
        ToWarehouseName = transaction.ToWarehouse?.WarehouseName,
        ToLocationId = transaction.ToLocationId,
        ToLocationCode = transaction.ToLocation?.LocationCode,
        ReferenceType = transaction.ReferenceType,
        ReferenceId = transaction.ReferenceId,
        PerformedBy = transaction.PerformedBy,
        PerformedByUsername = transaction.PerformedByUser?.Username,
        TransactionDate = transaction.TransactionDate,
        Notes = transaction.Notes
    };
}
