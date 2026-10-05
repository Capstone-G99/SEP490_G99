using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Inventory.Queries;

/// <summary>
/// Chronological movement history of a single instrument (FE1.2 / UC-06,
/// specs/api-contracts.md §3.5). Read-only view over the append-only
/// <see cref="InventoryTransaction"/> log.
/// </summary>
public record GetInstrumentHistoryQuery(
    long InstrumentId) : IRequest<Result<IReadOnlyList<InstrumentHistoryEntryDto>>>;

public class GetInstrumentHistoryQueryHandler
    : IRequestHandler<GetInstrumentHistoryQuery, Result<IReadOnlyList<InstrumentHistoryEntryDto>>>
{
    private readonly IUnitOfWork _uow;

    public GetInstrumentHistoryQueryHandler(IUnitOfWork uow)
    {
        _uow = uow;
    }

    /// <summary>
    /// Trả về timeline lịch sử giao dịch của một instrument
    /// (UC-06 trong specs/features.md FE1.2, specs/api-contracts.md §3.5).
    ///   - Rule: instrument phải tồn tại, nếu không → <c>Result.Failure(404)</c>;
    ///     instrument chưa có giao dịch nào vẫn trả 200 với danh sách rỗng
    ///     (một instrument mới nhận chưa ghi movement nào là trạng thái hợp lệ).
    ///   - Rule: chỉ đọc — không append, không update, không delete
    ///     (<c>AGENT.md</c> §4 append-only).
    ///   - Sort: <c>OccurredAt</c> <b>tăng dần</b> (cũ → mới) vì spec §3.5 yêu cầu
    ///     "chronological list" và FE vẽ timeline dọc; transaction log tổng (UC-11)
    ///     vẫn dùng thứ tự giảm dần cho grid.
    ///   - Mỗi entry gộp tên kho + mã vị trí thành chuỗi đọc được
    ///     (<c>"Main Warehouse / A-02"</c>) để FE hiển thị thẳng.
    /// Trả 200 với danh sách entry, 404 khi không tìm thấy instrument.
    /// </summary>
    /// <param name="request">Query chứa <c>InstrumentId</c> cần tra lịch sử.</param>
    /// <param name="cancellationToken">Token hủy từ pipeline.</param>
    /// <returns>Result&lt;IReadOnlyList&lt;InstrumentHistoryEntryDto&gt;&gt; theo thứ tự thời gian tăng dần.</returns>
    public async Task<Result<IReadOnlyList<InstrumentHistoryEntryDto>>> Handle(
        GetInstrumentHistoryQuery request,
        CancellationToken cancellationToken = default)
    {
        if (request.InstrumentId < 1)
        {
            return Result<IReadOnlyList<InstrumentHistoryEntryDto>>.Failure(
                "InstrumentId must be a positive number.", 400);
        }

        var instrument = await _uow.Instruments.GetByIdAsync(request.InstrumentId);
        if (instrument is null)
        {
            return Result<IReadOnlyList<InstrumentHistoryEntryDto>>.Failure(
                $"Instrument {request.InstrumentId} not found.", 404);
        }

        var transactions = await _uow.InventoryTransactions
            .GetByInstrumentAsync(request.InstrumentId, cancellationToken);

        var entries = transactions
            .OrderBy(t => t.TransactionDate)
            .ThenBy(t => t.InventoryTransactionId)
            .Select(t => new InstrumentHistoryEntryDto
            {
                InventoryTransactionId = t.InventoryTransactionId,
                TransactionType = t.TransactionType,
                FromLocation = FormatLocation(t.FromWarehouse?.WarehouseName, t.FromLocation?.LocationCode),
                ToLocation = FormatLocation(t.ToWarehouse?.WarehouseName, t.ToLocation?.LocationCode),
                PerformedByUsername = t.PerformedByUser?.Username,
                OccurredAt = t.TransactionDate,
                Notes = t.Notes,
                ReferenceType = t.ReferenceType,
                ReferenceId = t.ReferenceId
            })
            .ToList();

        return Result<IReadOnlyList<InstrumentHistoryEntryDto>>.Success(entries);
    }

    /// <summary>
    /// Gộp tên kho và mã vị trí thành nhãn hiển thị. Trả null khi cả hai vắng mặt
    /// (ví dụ dòng chỉ ghi <c>From</c> thì phần đích hiển thị rỗng) và bỏ qua
    /// phần null để không sinh chuỗi dạng <c>" / A-02"</c> hoặc <c>"Main / "</c>.
    /// </summary>
    private static string? FormatLocation(string? warehouseName, string? locationCode)
    {
        var parts = new[] { warehouseName, locationCode }
            .Where(part => !string.IsNullOrWhiteSpace(part))
            .ToArray();

        return parts.Length == 0 ? null : string.Join(" / ", parts);
    }
}
