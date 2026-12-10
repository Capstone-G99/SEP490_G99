using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class InspectionRepository : IInspectionRepository
{
    private readonly PianoBeautyDbContext _context;

    public InspectionRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<IReadOnlyList<Inspection>> GetAllAsync(
        long? instrumentId = null,
        long? inspectorId = null,
        string? result = null,
        CancellationToken cancellationToken = default)
    {
        var query = _context.Inspections
            .Include(inspection => inspection.Instrument)
            .Include(inspection => inspection.Inspector)
            .Include(inspection => inspection.Items)
            .AsNoTracking()
            .AsQueryable();

        if (instrumentId.HasValue)
        {
            query = query.Where(inspection => inspection.InstrumentId == instrumentId.Value);
        }

        if (inspectorId.HasValue)
        {
            query = query.Where(inspection => inspection.InspectorId == inspectorId.Value);
        }

        if (!string.IsNullOrWhiteSpace(result))
        {
            query = query.Where(inspection => inspection.Result == result);
        }

        return await query
            .OrderByDescending(inspection => inspection.InspectionDate)
            .ThenByDescending(inspection => inspection.InspectionId)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Inspection>> GetHistoryAsync(
        long instrumentId,
        CancellationToken cancellationToken = default)
    {
        return await _context.Inspections
            .Where(inspection => inspection.InstrumentId == instrumentId)
            .Include(inspection => inspection.Instrument)
            .Include(inspection => inspection.Inspector)
            .Include(inspection => inspection.Items)
            .AsNoTracking()
            .OrderBy(inspection => inspection.InspectionDate)
            .ThenBy(inspection => inspection.InspectionId)
            .ToListAsync(cancellationToken);
    }

    public async Task<Inspection?> GetByIdAsync(
        long inspectionId,
        CancellationToken cancellationToken = default)
    {
        return await _context.Inspections
            .Include(inspection => inspection.Instrument)
            .Include(inspection => inspection.Inspector)
            .Include(inspection => inspection.Items)
            .SingleOrDefaultAsync(inspection => inspection.InspectionId == inspectionId, cancellationToken);
    }

    public async Task<Inspection> AddAsync(
        Inspection inspection,
        CancellationToken cancellationToken = default)
    {
        inspection.CreatedAt = DateTime.UtcNow;
        _context.Inspections.Add(inspection);
        await _context.SaveChangesAsync(cancellationToken);
        return inspection;
    }

    public async Task<Inspection> CompleteAsync(
        Inspection inspection,
        IReadOnlyCollection<InspectionItem> items,
        CancellationToken cancellationToken = default)
    {
        var executionStrategy = _context.Database.CreateExecutionStrategy();

        await executionStrategy.ExecuteAsync(async () =>
        {
            await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);

            try
            {
                foreach (var item in items)
                {
                    inspection.Items.Add(item);
                }

                inspection.CreatedAt = DateTime.UtcNow;
                _context.Inspections.Add(inspection);
                await _context.SaveChangesAsync(cancellationToken);
                await transaction.CommitAsync(cancellationToken);
            }
            catch
            {
                await transaction.RollbackAsync(cancellationToken);
                throw;
            }
        });

        return inspection;
    }

    public async Task UpdateAsync(
        Inspection inspection,
        CancellationToken cancellationToken = default)
    {
        _context.Inspections.Update(inspection);
        await _context.SaveChangesAsync(cancellationToken);
    }

    public Task<int> CountItemsAsync(
        long inspectionId,
        CancellationToken cancellationToken = default)
    {
        return _context.InspectionItems.CountAsync(
            item => item.InspectionId == inspectionId,
            cancellationToken);
    }

    public Task<bool> InstrumentExistsAsync(
        long instrumentId,
        CancellationToken cancellationToken = default)
    {
        return _context.Instruments.AnyAsync(
            instrument => instrument.InstrumentId == instrumentId,
            cancellationToken);
    }

    public Task<bool> UserExistsAsync(
        long userId,
        CancellationToken cancellationToken = default)
    {
        return _context.Users.AnyAsync(
            user => user.UserId == userId && user.IsActive,
            cancellationToken);
    }
}
