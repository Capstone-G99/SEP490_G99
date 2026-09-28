using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IInspectionRepository
{
    Task<IReadOnlyList<Inspection>> GetAllAsync(
        long? instrumentId = null,
        long? inspectorId = null,
        string? result = null,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<Inspection>> GetHistoryAsync(
        long instrumentId,
        CancellationToken cancellationToken = default);

    Task<Inspection?> GetByIdAsync(long inspectionId, CancellationToken cancellationToken = default);
    Task<Inspection> AddAsync(Inspection inspection, CancellationToken cancellationToken = default);
    Task<Inspection> CompleteAsync(
        Inspection inspection,
        IReadOnlyCollection<InspectionItem> items,
        CancellationToken cancellationToken = default);
    Task UpdateAsync(Inspection inspection, CancellationToken cancellationToken = default);
    Task<int> CountItemsAsync(long inspectionId, CancellationToken cancellationToken = default);
    Task<bool> InstrumentExistsAsync(long instrumentId, CancellationToken cancellationToken = default);
    Task<bool> UserExistsAsync(long userId, CancellationToken cancellationToken = default);
}
