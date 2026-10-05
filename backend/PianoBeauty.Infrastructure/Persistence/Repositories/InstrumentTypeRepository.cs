using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public class InstrumentTypeRepository : IInstrumentTypeRepository
{
    private readonly PianoBeautyDbContext _context;

    public InstrumentTypeRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<InstrumentType?> GetByIdAsync(long id)
    {
        return await _context.InstrumentTypes.FindAsync(id);
    }

    public async Task<InstrumentType?> GetByNameAsync(string name)
    {
        return await _context.InstrumentTypes
            .FirstOrDefaultAsync(t => t.TypeName == name);
    }

    public async Task<IReadOnlyList<InstrumentType>> GetAllAsync()
    {
        return await _context.InstrumentTypes
            .OrderBy(t => t.TypeName)
            .ToListAsync();
    }

    public async Task<InstrumentType> AddAsync(InstrumentType instrumentType)
    {
        instrumentType.CreatedAt = DateTime.UtcNow;
        instrumentType.UpdatedAt = DateTime.UtcNow;
        _context.InstrumentTypes.Add(instrumentType);
        await _context.SaveChangesAsync();
        return instrumentType;
    }

    public async Task UpdateAsync(InstrumentType instrumentType)
    {
        instrumentType.UpdatedAt = DateTime.UtcNow;
        _context.InstrumentTypes.Update(instrumentType);
        await _context.SaveChangesAsync();
    }

    public async Task<bool> ExistsAsync(long id)
    {
        return await _context.InstrumentTypes.AnyAsync(t => t.InstrumentTypeId == id);
    }

    public async Task<bool> ExistsByNameAsync(string name, long? excludeId = null)
    {
        var query = _context.InstrumentTypes.Where(t => t.TypeName == name);
        if (excludeId.HasValue)
        {
            query = query.Where(t => t.InstrumentTypeId != excludeId.Value);
        }
        return await query.AnyAsync();
    }

    public async Task<int> CountAsync()
    {
        return await _context.InstrumentTypes.CountAsync();
    }
}
