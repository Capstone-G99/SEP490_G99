using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IAccessoryRepository
{
    Task<Accessory?> GetByIdAsync(long id, CancellationToken cancellationToken = default);
    Task UpdateAsync(Accessory accessory, CancellationToken cancellationToken = default);
}
