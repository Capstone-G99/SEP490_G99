using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class RepairOrderRepository : IRepairOrderRepository
{
    private readonly PianoBeautyDbContext _context;

    public RepairOrderRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<IReadOnlyList<RepairOrder>> GetAllAsync(
        long? instrumentId = null,
        long? technicianId = null,
        string? status = null,
        CancellationToken cancellationToken = default)
    {
        var query = _context.RepairOrders
            .Include(order => order.Instrument)
            .Include(order => order.Technician)
            .AsNoTracking()
            .AsQueryable();

        if (instrumentId.HasValue)
        {
            query = query.Where(order => order.InstrumentId == instrumentId.Value);
        }

        if (technicianId.HasValue)
        {
            query = query.Where(order => order.TechnicianId == technicianId.Value);
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            query = query.Where(order => order.Status == status);
        }

        return await query
            .OrderByDescending(order => order.CreatedAt)
            .ThenByDescending(order => order.RepairOrderId)
            .ToListAsync(cancellationToken);
    }

    public Task<RepairOrder?> GetByIdAsync(
        long repairOrderId,
        CancellationToken cancellationToken = default)
    {
        return _context.RepairOrders
            .Include(order => order.Instrument)
            .Include(order => order.Technician)
            .SingleOrDefaultAsync(order => order.RepairOrderId == repairOrderId, cancellationToken);
    }

    public async Task<RepairOrder> AddAsync(
        RepairOrder repairOrder,
        CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;
        repairOrder.CreatedAt = now;
        repairOrder.UpdatedAt = now;
        _context.RepairOrders.Add(repairOrder);
        await _context.SaveChangesAsync(cancellationToken);
        return repairOrder;
    }

    public async Task UpdateAsync(
        RepairOrder repairOrder,
        CancellationToken cancellationToken = default)
    {
        repairOrder.UpdatedAt = DateTime.UtcNow;
        _context.RepairOrders.Update(repairOrder);
        await _context.SaveChangesAsync(cancellationToken);
    }
}
