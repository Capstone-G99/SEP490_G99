using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class ReceivingInspectionRepository : IReceivingInspectionRepository
{
    private readonly PianoBeautyDbContext _context;

    public ReceivingInspectionRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<ReceivingInspection?> GetLatestForRecordAsync(
        long receivingRecordId,
        CancellationToken cancellationToken = default)
    {
        return await _context.ReceivingInspections
            .Where(i => i.ReceivingRecordId == receivingRecordId)
            .OrderByDescending(i => i.InspectionDate)
            .ThenByDescending(i => i.ReceivingInspectionId)
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<ReceivingInspection> AddAsync(
        ReceivingInspection inspection,
        CancellationToken cancellationToken = default)
    {
        inspection.CreatedAt = DateTime.UtcNow;
        _context.ReceivingInspections.Add(inspection);
        await _context.SaveChangesAsync(cancellationToken);
        return inspection;
    }

    public Task<bool> UserExistsAsync(
        long userId,
        CancellationToken cancellationToken = default)
    {
        return _context.Users
            .AnyAsync(u => u.UserId == userId && u.IsActive, cancellationToken);
    }
}
