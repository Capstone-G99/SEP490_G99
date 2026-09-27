using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class InspectionItemRepository : IInspectionItemRepository
{
    private readonly PianoBeautyDbContext _context;

    public InspectionItemRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<IReadOnlyList<InspectionItem>> GetAllAsync(
        long? inspectionId = null,
        CancellationToken cancellationToken = default)
    {
        var query = _context.InspectionItems
            .Include(item => item.Inspection)
            .AsNoTracking()
            .AsQueryable();

        if (inspectionId.HasValue)
        {
            query = query.Where(item => item.InspectionId == inspectionId.Value);
        }

        return await query
            .OrderBy(item => item.InspectionId)
            .ThenBy(item => item.InspectionItemId)
            .ToListAsync(cancellationToken);
    }

    public Task<InspectionItem?> GetByIdAsync(
        long inspectionItemId,
        CancellationToken cancellationToken = default)
    {
        return _context.InspectionItems
            .Include(item => item.Inspection)
            .SingleOrDefaultAsync(
                item => item.InspectionItemId == inspectionItemId,
                cancellationToken);
    }

    public async Task<InspectionItem> AddAsync(
        InspectionItem inspectionItem,
        CancellationToken cancellationToken = default)
    {
        _context.InspectionItems.Add(inspectionItem);
        await _context.SaveChangesAsync(cancellationToken);
        return inspectionItem;
    }

    public async Task UpdateAsync(
        InspectionItem inspectionItem,
        CancellationToken cancellationToken = default)
    {
        _context.InspectionItems.Update(inspectionItem);
        await _context.SaveChangesAsync(cancellationToken);
    }
}
