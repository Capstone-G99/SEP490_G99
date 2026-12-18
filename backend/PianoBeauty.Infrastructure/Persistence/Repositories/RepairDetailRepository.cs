using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class RepairDetailRepository : IRepairDetailRepository
{
    private readonly PianoBeautyDbContext _context;

    public RepairDetailRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<Dictionary<long, string?>> GetLatestTypesAsync(
        IReadOnlyList<long> repairOrderIds,
        CancellationToken cancellationToken = default)
    {
        if (repairOrderIds.Count == 0)
        {
            return [];
        }

        return await _context.RepairOrders
            .AsNoTracking()
                    .Where(order => repairOrderIds.Contains(order.RepairOrderId))
                    .Select(order => new
                    {
                        order.RepairOrderId,
                        Type = _context.RepairDetails
                            .Where(detail => detail.RepairOrderId == order.RepairOrderId)
                            .OrderByDescending(detail => detail.RepairDetailId)
                                .Select(detail => detail.RepairType)
                                .FirstOrDefault()
                    })
                    .ToDictionaryAsync(order => order.RepairOrderId, order => order.Type, cancellationToken);
    }

    public async Task<IReadOnlyList<RepairDetail>> GetAllAsync(
        long? repairOrderId = null,
        string? status = null,
        CancellationToken cancellationToken = default)
    {
        var query = _context.RepairDetails
            .AsNoTracking()
            .AsQueryable();

        if (repairOrderId.HasValue)
        {
            query = query.Where(detail => detail.RepairOrderId == repairOrderId.Value);
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            query = query.Where(detail => detail.Status == status);
        }

        return await query
            .OrderBy(detail => detail.CreatedAt)
            .ThenBy(detail => detail.RepairDetailId)
            .ToListAsync(cancellationToken);
    }

    public Task<RepairDetail?> GetByIdAsync(
        long repairDetailId,
        CancellationToken cancellationToken = default)
    {
        return _context.RepairDetails
            .SingleOrDefaultAsync(detail => detail.RepairDetailId == repairDetailId, cancellationToken);
    }

    public async Task<RepairDetail> AddAsync(
        RepairDetail repairDetail,
        CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;
        repairDetail.CreatedAt = now;
        repairDetail.UpdatedAt = now;
        _context.RepairDetails.Add(repairDetail);
        await _context.SaveChangesAsync(cancellationToken);
        return repairDetail;
    }

    public async Task UpdateAsync(
        RepairDetail repairDetail,
        CancellationToken cancellationToken = default)
    {
        repairDetail.UpdatedAt = DateTime.UtcNow;
        _context.RepairDetails.Update(repairDetail);
        await _context.SaveChangesAsync(cancellationToken);
    }
}
