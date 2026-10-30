using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class AccessoryRepository(PianoBeautyDbContext context) : IAccessoryRepository
{
    public Task<Accessory?> GetByIdAsync(long id, CancellationToken cancellationToken = default) =>
        context.Accessories.SingleOrDefaultAsync(item => item.AccessoryId == id, cancellationToken);

    public async Task UpdateAsync(Accessory accessory, CancellationToken cancellationToken = default)
    {
        context.Accessories.Update(accessory);
        await context.SaveChangesAsync(cancellationToken);
    }
}
