using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class OutboundOrderRepository : IOutboundOrderRepository
{
    private readonly PianoBeautyDbContext _context;
    public OutboundOrderRepository(PianoBeautyDbContext context) => _context = context;

    public async Task<IReadOnlyList<OutboundOrder>> GetAllAsync(CancellationToken cancellationToken = default)
    {
        return await _context.OutboundOrders
            .AsNoTracking()
            .Include(x => x.DispatchOrder)
            .Include(x => x.Creator)
            .Include(x => x.Items)
                .ThenInclude(x => x.RepairOrder)
                .ThenInclude(x => x!.Technician)
                .ThenInclude(x => x!.Role)
            .Include(x => x.Items)
                .ThenInclude(x => x.InventoryTransaction)
            .Include(x => x.AssignedStaff)
                .Where(x => x.Status != "Deleted")
            .OrderByDescending(x => x.CreatedAt)
                .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<OutboundOrder>> GetByRepairOrderIdsAsync(
        IReadOnlyCollection<long> repairOrderIds,
        CancellationToken cancellationToken = default)
    {
        if (repairOrderIds.Count == 0)
        {
            return Array.Empty<OutboundOrder>();
        }

        return await _context.OutboundOrders
            .AsNoTracking()
            .Where(order => order.Status != "Deleted"
                && order.Items.Any(item => item.RepairOrderId.HasValue
                    && repairOrderIds.Contains(item.RepairOrderId.Value)))
            .Include(order => order.Items)
            .ToListAsync(cancellationToken);
    }

    public Task<OutboundOrder?> GetByIdAsync(long id, CancellationToken cancellationToken = default)
    {
        return _context.OutboundOrders
            .Include(x => x.DispatchOrder)
            .Include(x => x.AssignedStaff)
            .Include(x => x.Creator)
            .Include(x => x.Items)
                .ThenInclude(x => x.Instrument)
                .ThenInclude(x => x.Model)
                .ThenInclude(x => x.Brand)
            .Include(x => x.Items)
                .ThenInclude(x => x.InventoryTransaction)
            .FirstOrDefaultAsync(x => x.OutboundOrderId == id && x.Status != "Deleted", cancellationToken);
    }

    public Task<bool> CodeExistsAsync(
        string code,
        long? excludeId = null,
        CancellationToken cancellationToken = default)
    {
        return _context.OutboundOrders.AnyAsync(x => x.OrderCode == code && (!excludeId.HasValue || x.OutboundOrderId != excludeId), cancellationToken);
    }

    public async Task<OutboundOrder> AddAsync(OutboundOrder order, CancellationToken cancellationToken = default)
    {
        _context.OutboundOrders.Add(order);
        await _context.SaveChangesAsync(cancellationToken);
        return order;
    }

    public async Task UpdateAsync(OutboundOrder order, CancellationToken cancellationToken = default)
    {
        order.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteAsync(OutboundOrder order, CancellationToken cancellationToken = default)
    {
        _context.OutboundOrders.Remove(order);
        await _context.SaveChangesAsync(cancellationToken);
    }
}
