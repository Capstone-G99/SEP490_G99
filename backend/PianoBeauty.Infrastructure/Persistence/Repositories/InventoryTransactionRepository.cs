using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class InventoryTransactionRepository : IInventoryTransactionRepository
{
    private readonly PianoBeautyDbContext _context;

    public InventoryTransactionRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    /// <summary>
    /// Trả về một trang của nhật ký giao dịch, mới nhất trước, cho màn hình
    /// tìm kiếm movement (specs/api-contracts.md §4.4).
    ///   - Bộ lọc dùng toán AND; <c>transactionType</c> so khớp chuỗi chính xác
    ///     và <b>không</b> whitelist để các dòng lịch sử cũ vẫn tra cứu được.
    ///   - <c>warehouseId</c> khớp kho đầu <b>hoặc</b> kho đích nên lọc "tồn tại
    ///     tại kho" vẫn đúng cho cả dòng nhập lẫn dòng xuất.
    ///   - Sort <c>TransactionDate</c> giảm dần, tie-break bằng
    ///     <c>InventoryTransactionId</c> giảm dần để phân trang ổn định khi
    ///     nhiều giao dịch trùng giây.
    ///   - <c>AsNoTracking</c> + <c>Include</c> navigation để map DTO mà không
    ///     theo dõi entity của nhật ký append-only.
    /// </summary>
    public async Task<IReadOnlyList<InventoryTransaction>> GetAllAsync(
        long? instrumentId = null,
        string? transactionType = null,
        DateTime? from = null,
        DateTime? to = null,
        long? warehouseId = null,
        long? performedBy = null,
        int page = 1,
        int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var query = ApplyFilters(
            BaseQuery(),
            instrumentId, transactionType, from, to, warehouseId, performedBy);

        return await query
            .OrderByDescending(t => t.TransactionDate)
            .ThenByDescending(t => t.InventoryTransactionId)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);
    }

    /// <summary>
    /// Đếm số dòng khớp đúng bộ lọc của <see cref="GetAllAsync"/> để handler dựng
    /// <c>PagedResult</c> mà không phải nạp toàn bộ nhật ký.
    /// </summary>
    public async Task<int> CountAsync(
        long? instrumentId = null,
        string? transactionType = null,
        DateTime? from = null,
        DateTime? to = null,
        long? warehouseId = null,
        long? performedBy = null,
        CancellationToken cancellationToken = default)
    {
        var query = ApplyFilters(
            _context.InventoryTransactions.AsNoTracking().AsQueryable(),
            instrumentId, transactionType, from, to, warehouseId, performedBy);

        return await query.CountAsync(cancellationToken);
    }

    /// <summary>
    /// Trả về toàn bộ giao dịch của một instrument theo thứ tự thời gian tăng dần
    /// cho timeline lịch sử (FE1.2 / UC-06). Không phân trang vì lịch sử một
    /// instrument ngắn và FE cần thứ tự đầy đủ để vẽ timeline.
    /// </summary>
    public async Task<IReadOnlyList<InventoryTransaction>> GetByInstrumentAsync(
        long instrumentId,
        CancellationToken cancellationToken = default)
    {
        return await BaseQuery()
            .Where(t => t.InstrumentId == instrumentId)
            .OrderBy(t => t.TransactionDate)
            .ThenBy(t => t.InventoryTransactionId)
            .ToListAsync(cancellationToken);
    }

    public async Task<InventoryTransaction> AddAsync(
        InventoryTransaction transaction,
        CancellationToken cancellationToken = default)
    {
        if (transaction.TransactionDate == default)
        {
            transaction.TransactionDate = DateTime.UtcNow;
        }

        _context.InventoryTransactions.Add(transaction);
        await _context.SaveChangesAsync(cancellationToken);
        return transaction;
    }

    /// <summary>
    /// Nền tảng của các truy vấn đọc: không tracking + nạp sẵn navigation để map
    /// DTO (mã kho, mã vị trí, tên người thực hiện) trong một round-trip.
    /// </summary>
    private IQueryable<InventoryTransaction> BaseQuery() =>
        _context.InventoryTransactions
            .AsNoTracking()
            .AsQueryable()
            .Include(t => t.Instrument)
            .Include(t => t.FromWarehouse)
            .Include(t => t.FromLocation)
            .Include(t => t.ToWarehouse)
            .Include(t => t.ToLocation)
            .Include(t => t.PerformedByUser);

    private static IQueryable<InventoryTransaction> ApplyFilters(
        IQueryable<InventoryTransaction> query,
        long? instrumentId,
        string? transactionType,
        DateTime? from,
        DateTime? to,
        long? warehouseId,
        long? performedBy)
    {
        if (instrumentId.HasValue)
        {
            query = query.Where(t => t.InstrumentId == instrumentId.Value);
        }

        // So khớp chuỗi chính xác, cố ý không whitelist: nhật ký là append-only
        // nên giá trị lịch sử phải luôn tra cứu được, kể cả sau khi bộ giá trị
        // được mở rộng về sau.
        if (!string.IsNullOrWhiteSpace(transactionType))
        {
            query = query.Where(t => t.TransactionType == transactionType);
        }

        if (from.HasValue)
        {
            query = query.Where(t => t.TransactionDate >= from.Value);
        }

        if (to.HasValue)
        {
            query = query.Where(t => t.TransactionDate <= to.Value);
        }

        if (warehouseId.HasValue)
        {
            query = query.Where(t => t.FromWarehouseId == warehouseId.Value
                                     || t.ToWarehouseId == warehouseId.Value);
        }

        if (performedBy.HasValue)
        {
            query = query.Where(t => t.PerformedBy == performedBy.Value);
        }

        return query;
    }
}
