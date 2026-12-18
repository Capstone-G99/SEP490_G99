using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class AccessoryRepository(PianoBeautyDbContext context) : IAccessoryRepository
{
    public Task<Accessory?> GetByIdAsync(long id, CancellationToken cancellationToken = default)
    {
        return context.Accessories.SingleOrDefaultAsync(item => item.AccessoryId == id, cancellationToken);
    }

    public async Task UpdateAsync(Accessory accessory, CancellationToken cancellationToken = default)
    {
        context.Accessories.Update(accessory);
        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task<List<Accessory>> ListAsync(
        string? search,
        string? category,
        long? locationId,
        CancellationToken ct)
    {
        IQueryable<Accessory> query = context.Accessories.Include(a => a.Location).AsNoTracking();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLower();
            query = query.Where(a => a.AccessoryName.ToLower().Contains(s) || a.AccessoryCode.ToLower().Contains(s));
        }

        if (!string.IsNullOrWhiteSpace(category))
        {
            var c = category.Trim().ToLower();
            query = query.Where(a => a.Category != null && a.Category.ToLower() == c);
        }

        if (locationId.HasValue)
        {
            query = query.Where(a => a.LocationId == locationId.Value);
        }

        return await query.OrderByDescending(a => a.CreatedAt).ToListAsync(ct);
    }

    public Task<Accessory?> GetWithLocationAsync(long id, CancellationToken ct)
    {
        return context.Accessories
            .AsNoTracking()
            .Include(a => a.Location)
            .FirstOrDefaultAsync(a => a.AccessoryId == id, ct);
    }

    public async Task AddAsync(Accessory item, CancellationToken ct)
    {
        if (!item.AccessoryCode.StartsWith(AccessoryCodeAllocator.TemporaryPrefix, StringComparison.Ordinal))
        {
            context.Accessories.Add(item);
            await context.SaveChangesAsync(ct);
            return;
        }
        await SequentialDocumentCode.SaveAsync(context, () =>
        {
            context.Accessories.Add(item);
            return Task.CompletedTask;
        }, () => AccessoryCodeAllocator.AssignAsync(context, item, ct), ct);
    }

    public async Task RemoveAsync(Accessory item, CancellationToken ct)
    {
        context.Accessories.Remove(item);
        await context.SaveChangesAsync(ct);
    }

}
