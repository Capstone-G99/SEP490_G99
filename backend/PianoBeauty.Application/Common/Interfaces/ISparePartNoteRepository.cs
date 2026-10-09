using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface ISparePartNoteRepository
{
    Task<IReadOnlyList<SparePartNote>> GetAllAsync(
        string? status = null,
        CancellationToken cancellationToken = default);

    Task<SparePartNote?> GetByIdAsync(long id, CancellationToken cancellationToken = default);

    /// <summary>
    /// Tạo Note mới cùng Items trong 1 transaction.
    /// </summary>
    Task<SparePartNote> AddAsync(SparePartNote note, CancellationToken cancellationToken = default);

    /// <summary>
    /// Cập nhật Note + thay thế Items. Trả về Note sau update.
    /// </summary>
    Task<SparePartNote> UpdateAsync(SparePartNote note, CancellationToken cancellationToken = default);

    Task<bool> DeleteAsync(long id, CancellationToken cancellationToken = default);

    /// <summary>
    /// Đánh dấu Note là đã convert sang Proposal. Trả về Note sau update.
    /// </summary>
    Task<SparePartNote> MarkConvertedAsync(
        long noteId,
        long proposalId,
        CancellationToken cancellationToken = default);
}