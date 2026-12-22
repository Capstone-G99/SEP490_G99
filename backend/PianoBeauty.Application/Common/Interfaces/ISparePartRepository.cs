using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface ISparePartRepository
{
    /// <summary>
    /// Truy vấn danh sách linh kiện có áp dụng các bộ lọc tùy chọn.
    /// </summary>
    /// <param name="search">Từ khóa tìm kiếm (PartName / PartCode / Description, không phân biệt hoa thường).</param>
    /// <param name="category">Lọc theo Category chính xác; null/empty = bỏ qua.</param>
    /// <param name="belowThreshold">true = chỉ trả Items StockQuantity &lt; MinStockThreshold; null = bỏ qua.</param>
    /// <param name="cancellationToken">Token hủy.</param>
    /// <returns>Danh sách Item sắp xếp theo Category rồi PartName.</returns>
    Task<IReadOnlyList<SparePart>> GetAllAsync(
        string? search = null,
        string? category = null,
        bool? belowThreshold = null,
        CancellationToken cancellationToken = default);

    Task<SparePart?> GetByIdAsync(long id, CancellationToken cancellationToken = default);

    Task<SparePart?> GetByCodeAsync(string partCode, CancellationToken cancellationToken = default);

    Task<bool> ExistsByCodeAsync(
        string partCode,
        long? excludeId = null,
        CancellationToken cancellationToken = default);

    Task<SparePart> AddAsync(SparePart entity, CancellationToken cancellationToken = default);

    Task<SparePart> UpdateAsync(SparePart entity, CancellationToken cancellationToken = default);

    Task<bool> DeleteAsync(long id, CancellationToken cancellationToken = default);

    Task<bool> ExistsAsync(long id, CancellationToken cancellationToken = default);

    /// <summary>
    /// Tăng/giảm tồn kho (atomic). Trả về false nếu không đủ tồn kho để trừ.
    /// </summary>
    Task<bool> AdjustStockAsync(long id, int delta, CancellationToken cancellationToken = default);

    Task<Dictionary<long, decimal>> GetPendingWorkshopQuantitiesAsync(List<long> ids, CancellationToken ct);

    /// <summary>
    /// Lấy tổng số thùng hàng trong kho cho danh sách linh kiện.
    /// </summary>
    Task<Dictionary<long, int>> GetBoxCountsAsync(
        IEnumerable<long> sparePartIds,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Lấy danh sách các nhánh giá nhập theo từng linh kiện (nhóm theo giá nhập: giá, tổng số thùng, tổng số lượng).
    /// </summary>
    Task<Dictionary<long, List<PianoBeauty.Application.Features.SpareParts.DTOs.SparePartPriceBranchDto>>> GetPriceBranchesAsync(
        IEnumerable<long> sparePartIds,
        CancellationToken cancellationToken = default);
}
