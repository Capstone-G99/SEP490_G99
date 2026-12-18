using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IAccessoryRepository
{
    Task<Accessory?> GetByIdAsync(long id, CancellationToken cancellationToken = default);
    Task UpdateAsync(Accessory accessory, CancellationToken cancellationToken = default);

    Task<List<Accessory>> ListAsync(
        string? search,
        string? category,
        long? locationId,
        CancellationToken ct);
    Task<Accessory?> GetWithLocationAsync(long id, CancellationToken ct);
    Task AddAsync(Accessory item, CancellationToken ct);
    Task RemoveAsync(Accessory item, CancellationToken ct);

}
