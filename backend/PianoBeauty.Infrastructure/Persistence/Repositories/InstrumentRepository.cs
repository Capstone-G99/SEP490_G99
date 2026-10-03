using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public class InstrumentRepository : IInstrumentRepository
{
    private readonly PianoBeautyDbContext _context;

    public InstrumentRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<Instrument?> GetByIdAsync(long id)
    {
        return await _context.Instruments.FindAsync(id);
    }

    public async Task<Instrument?> GetByIdWithDetailsAsync(long id)
    {
        return await _context.Instruments
            .Include(i => i.Batch)
            .Include(i => i.InstrumentType)
            .Include(i => i.Model)
            .ThenInclude(m => m.Brand)
            .Include(i => i.Warehouse)
            .Include(i => i.Location)
            .FirstOrDefaultAsync(i => i.InstrumentId == id);
    }

    public async Task<Instrument?> GetByInventoryNumberAsync(string inventoryNumber)
    {
        return await _context.Instruments
            .FirstOrDefaultAsync(i => i.InventoryNumber == inventoryNumber);
    }

    public async Task<Instrument?> GetBySerialNumberAsync(string serialNumber)
    {
        return await _context.Instruments
            .FirstOrDefaultAsync(i => i.SerialNumber == serialNumber);
    }

    public async Task<IReadOnlyList<Instrument>> GetAllAsync()
    {
        return await _context.Instruments
            .Include(i => i.InstrumentType)
            .Include(i => i.Model)
            .ThenInclude(m => m.Brand)
            .Include(i => i.Warehouse)
            .Include(i => i.Location)
            .OrderByDescending(i => i.CreatedAt)
            .ToListAsync();
    }

    public async Task<Instrument> AddAsync(Instrument instrument)
    {
        instrument.CreatedAt = DateTime.UtcNow;
        instrument.UpdatedAt = DateTime.UtcNow;
        _context.Instruments.Add(instrument);
        await _context.SaveChangesAsync();
        return instrument;
    }

    public async Task UpdateAsync(Instrument instrument)
    {
        instrument.UpdatedAt = DateTime.UtcNow;
        _context.Instruments.Update(instrument);
        await _context.SaveChangesAsync();
    }

    public async Task<bool> ExistsAsync(long id)
    {
        return await _context.Instruments.AnyAsync(i => i.InstrumentId == id);
    }

    public async Task<bool> ExistsByInventoryNumberAsync(string inventoryNumber, long? excludeId = null)
    {
        var query = _context.Instruments.Where(i => i.InventoryNumber == inventoryNumber);
        if (excludeId.HasValue)
        {
            query = query.Where(i => i.InstrumentId != excludeId.Value);
        }
        return await query.AnyAsync();
    }

    public async Task<bool> ExistsBySerialNumberAsync(string serialNumber, long? excludeId = null)
    {
        if (string.IsNullOrWhiteSpace(serialNumber))
            return false;

        var query = _context.Instruments.Where(i => i.SerialNumber == serialNumber);
        if (excludeId.HasValue)
        {
            query = query.Where(i => i.InstrumentId != excludeId.Value);
        }
        return await query.AnyAsync();
    }

    public async Task<int> CountAsync()
    {
        return await _context.Instruments.CountAsync();
    }
}
