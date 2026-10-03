using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public class InstrumentModelRepository : IInstrumentModelRepository
{
    private readonly PianoBeautyDbContext _context;

    public InstrumentModelRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<InstrumentModel?> GetByIdAsync(long id)
    {
        return await _context.InstrumentModels.FindAsync(id);
    }

    public async Task<InstrumentModel?> GetByIdWithDetailsAsync(long id)
    {
        return await _context.InstrumentModels
            .Include(m => m.Brand)
            .Include(m => m.InstrumentType)
            .FirstOrDefaultAsync(m => m.ModelId == id);
    }

    public async Task<IReadOnlyList<InstrumentModel>> GetAllAsync()
    {
        return await _context.InstrumentModels
            .Include(m => m.Brand)
            .Include(m => m.InstrumentType)
            .OrderBy(m => m.ModelName)
            .ToListAsync();
    }

    public async Task<IReadOnlyList<InstrumentModel>> GetByBrandIdAsync(long brandId)
    {
        return await _context.InstrumentModels
            .Include(m => m.InstrumentType)
            .Where(m => m.BrandId == brandId)
            .OrderBy(m => m.ModelName)
            .ToListAsync();
    }

    public async Task<IReadOnlyList<InstrumentModel>> GetByTypeIdAsync(long typeId)
    {
        return await _context.InstrumentModels
            .Include(m => m.Brand)
            .Where(m => m.InstrumentTypeId == typeId)
            .OrderBy(m => m.ModelName)
            .ToListAsync();
    }

    public async Task<InstrumentModel> AddAsync(InstrumentModel model)
    {
        model.CreatedAt = DateTime.UtcNow;
        model.UpdatedAt = DateTime.UtcNow;
        _context.InstrumentModels.Add(model);
        await _context.SaveChangesAsync();
        return model;
    }

    public async Task UpdateAsync(InstrumentModel model)
    {
        model.UpdatedAt = DateTime.UtcNow;
        _context.InstrumentModels.Update(model);
        await _context.SaveChangesAsync();
    }

    public async Task<bool> ExistsAsync(long id)
    {
        return await _context.InstrumentModels.AnyAsync(m => m.ModelId == id);
    }

    public async Task<bool> ExistsByBrandAndNameAsync(long brandId, string name, long? excludeId = null)
    {
        var query = _context.InstrumentModels
            .Where(m => m.BrandId == brandId && m.ModelName == name);
        if (excludeId.HasValue)
        {
            query = query.Where(m => m.ModelId != excludeId.Value);
        }
        return await query.AnyAsync();
    }

    public async Task<int> CountAsync()
    {
        return await _context.InstrumentModels.CountAsync();
    }
}
