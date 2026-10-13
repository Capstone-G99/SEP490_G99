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
            null,
            request.PerformedBy,
            cancellationToken);

        var items = await _transactions.GetAllAsync(
            request.InstrumentId,
            request.TransactionType,
            request.From,
            request.To,
            null,
            request.PerformedBy,
            page,
            pageSize,
            cancellationToken);

        var dtos = items.Select(Map).ToList();

        return Result<PagedResult<InventoryTransactionDto>>.Success(
            new PagedResult<InventoryTransactionDto>(dtos, total, page, pageSize));
    }

    private static InventoryTransactionDto Map(InventoryTransaction transaction) => new()
    {
        InventoryTransactionId = transaction.InventoryTransactionId,
        InstrumentId = transaction.InstrumentId,
        InventoryNumber = transaction.Instrument?.InventoryNumber ?? string.Empty,
        TransactionType = transaction.TransactionType,
        FromLocationId = transaction.FromLocationId,
        FromLocationCode = transaction.FromLocation?.LocationCode,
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
