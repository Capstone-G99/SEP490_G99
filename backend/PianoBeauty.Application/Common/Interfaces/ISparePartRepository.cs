using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface ISparePartRepository
{
    Task<IReadOnlyList<SparePart>> GetAllAsync(
        string? search = null,
        string? category = null,
        CancellationToken cancellationToken = default);

    Task<SparePart?> GetByIdAsync(long id, CancellationToken cancellationToken = default);

    Task<SparePart?> GetByCodeAsync(string partCode, CancellationToken cancellationToken = default);

    Task<bool> ExistsByCodeAsync(string partCode, long? excludeId = null, CancellationToken cancellationToken = default);

    Task<SparePart> AddAsync(SparePart entity, CancellationToken cancellationToken = default);

    Task<SparePart> UpdateAsync(SparePart entity, CancellationToken cancellationToken = default);

    Task<bool> DeleteAsync(long id, CancellationToken cancellationToken = default);

    Task<bool> ExistsAsync(long id, CancellationToken cancellationToken = default);

    /// <summary>
    /// Tăng/giảm tồn kho (atomic). Trả về false nếu không đủ tồn kho để trừ.
    /// </summary>
    Task<bool> AdjustStockAsync(long id, int delta, CancellationToken cancellationToken = default);
}
