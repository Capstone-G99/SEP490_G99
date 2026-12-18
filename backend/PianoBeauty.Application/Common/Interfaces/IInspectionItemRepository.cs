using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IInspectionItemRepository
{
    Task<IReadOnlyList<InspectionItem>> GetAllAsync(
        long? inspectionId = null,
        CancellationToken cancellationToken = default);

    Task<InspectionItem?> GetByIdAsync(long inspectionItemId, CancellationToken cancellationToken = default);
    Task<InspectionItem> AddAsync(
        InspectionItem inspectionItem,
        CancellationToken cancellationToken = default);
    Task UpdateAsync(
        InspectionItem inspectionItem,
        CancellationToken cancellationToken = default);
}
