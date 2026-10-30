using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class OrderHandoverRepository : IOrderHandoverRepository
{
    private readonly PianoBeautyDbContext _context;

    public OrderHandoverRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<IReadOnlyList<OrderHandover>> GetAllAsync(
        string? status = null,
        string? search = null,
        CancellationToken cancellationToken = default)
    {
        var query = _context.OrderHandovers
            .Include(x => x.SaleStaff)
            .Include(x => x.OutboundOrder).ThenInclude(o => o.DispatchOrder)
            .Include(x => x.Items).ThenInclude(i => i.Instrument).ThenInclude(inst => inst.Model).ThenInclude(m => m.Brand)
            .Include(x => x.Items).ThenInclude(i => i.Instrument).ThenInclude(inst => inst.Location)
            .Include(x => x.Items).ThenInclude(i => i.Accessory)
            .AsNoTracking()
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(status))
        {
            var st = status.Trim();
            if (st is "WAITING_PICKING" or "OUTBOUND_CREATED")
            {
                query = query.Where(x => x.Status == "WAITING_PICKING" || x.Status == "OUTBOUND_CREATED");
            }
            else
            {
                query = query.Where(x => x.Status == st);
            }
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(x =>
                x.HandoverCode.ToLower().Contains(term) ||
                x.CustomerName.ToLower().Contains(term) ||
                (x.CustomerPhone != null && x.CustomerPhone.Contains(term)) ||
                (x.SaleStaff.FullName != null && x.SaleStaff.FullName.ToLower().Contains(term)) ||
                (x.SaleStaff.Username != null && x.SaleStaff.Username.ToLower().Contains(term)));
        }

        return await query
            .OrderByDescending(x => x.CreatedAt)
            .ToListAsync(cancellationToken);
    }

    public Task<OrderHandover?> GetByIdAsync(long id, CancellationToken cancellationToken = default)
    {
        return _context.OrderHandovers
            .Include(x => x.SaleStaff)
            .Include(x => x.OutboundOrder).ThenInclude(o => o.DispatchOrder)
            .Include(x => x.Items).ThenInclude(i => i.Instrument).ThenInclude(inst => inst.Model).ThenInclude(m => m.Brand)
            .Include(x => x.Items).ThenInclude(i => i.Instrument).ThenInclude(inst => inst.Location)
            .Include(x => x.Items).ThenInclude(i => i.Accessory)
            .FirstOrDefaultAsync(x => x.OrderHandoverId == id, cancellationToken);
    }

    public Task<OrderHandover?> GetByOutboundOrderIdAsync(long outboundOrderId, CancellationToken cancellationToken = default)
    {
        return _context.OrderHandovers
            .Include(x => x.SaleStaff)
            .Include(x => x.OutboundOrder).ThenInclude(o => o.DispatchOrder)
            .Include(x => x.Items)
            .ThenInclude(i => i.Accessory)
            .FirstOrDefaultAsync(x => x.OutboundOrderId == outboundOrderId, cancellationToken);
    }

    public Task<bool> CodeExistsAsync(string code, long? excludeId = null, CancellationToken cancellationToken = default)
    {
        return _context.OrderHandovers.AnyAsync(
            x => x.HandoverCode == code && (!excludeId.HasValue || x.OrderHandoverId != excludeId),
            cancellationToken);
    }

    public async Task<OrderHandover> AddAsync(OrderHandover handover, CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;
        if (handover.CreatedAt == default) handover.CreatedAt = now;
        if (handover.UpdatedAt == default) handover.UpdatedAt = now;
        _context.OrderHandovers.Add(handover);
        await _context.SaveChangesAsync(cancellationToken);
        return handover;
    }

    public async Task UpdateAsync(OrderHandover handover, CancellationToken cancellationToken = default)
    {
        handover.UpdatedAt = DateTime.UtcNow;
        _context.OrderHandovers.Update(handover);
        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteAsync(OrderHandover handover, CancellationToken cancellationToken = default)
    {
        _context.OrderHandovers.Remove(handover);
        await _context.SaveChangesAsync(cancellationToken);
    }
}

