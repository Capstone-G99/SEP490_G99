using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class PurchaseProposalRepository : IPurchaseProposalRepository
{
    private readonly PianoBeautyDbContext _context;

    public PurchaseProposalRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<IReadOnlyList<PurchaseProposal>> GetAllAsync(
        string? status = null,
        CancellationToken cancellationToken = default)
    {
        var query = HydratedQuery().AsNoTracking();
        if (!string.IsNullOrWhiteSpace(status))
            query = query.Where(item => item.Status == status.Trim());

        return await query
            .OrderByDescending(item => item.CreatedAt)
            .ToListAsync(cancellationToken);
    }

    public Task<int> CountForDateAsync(DateOnly date, CancellationToken cancellationToken = default)
    {
        var from = date.ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);
        var to = from.AddDays(1);
        return _context.PurchaseProposals.CountAsync(
            item => item.CreatedAt >= from && item.CreatedAt < to,
            cancellationToken);
    }

    public Task<PurchaseProposal?> GetByIdAsync(long id, CancellationToken cancellationToken = default) =>
        HydratedQuery().SingleOrDefaultAsync(item => item.PurchaseProposalId == id, cancellationToken);

    public Task<bool> ExistsAsync(long id, CancellationToken cancellationToken = default) =>
        _context.PurchaseProposals.AnyAsync(item => item.PurchaseProposalId == id, cancellationToken);

    public Task<bool> WarehouseExistsAsync(long warehouseId, CancellationToken cancellationToken = default) =>
        _context.Warehouses.AnyAsync(item => item.WarehouseId == warehouseId, cancellationToken);

    public Task<bool> ModelBelongsToTypeAsync(
        long modelId,
        long instrumentTypeId,
        CancellationToken cancellationToken = default) =>
        _context.InstrumentModels.AnyAsync(
            item => item.ModelId == modelId && item.InstrumentTypeId == instrumentTypeId,
            cancellationToken);

    public async Task<PurchaseProposal> CreateAsync(
        PurchaseProposal proposal,
        CancellationToken cancellationToken = default)
    {
        _context.PurchaseProposals.Add(proposal);
        await _context.SaveChangesAsync(cancellationToken);

        return await HydratedQuery()
            .AsNoTracking()
            .SingleAsync(item => item.PurchaseProposalId == proposal.PurchaseProposalId, cancellationToken);
    }

    public async Task<PurchaseProposal> UpdateAsync(
        PurchaseProposal proposal,
        CancellationToken cancellationToken = default)
    {
        proposal.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(cancellationToken);
        return await HydratedQuery().AsNoTracking()
            .SingleAsync(item => item.PurchaseProposalId == proposal.PurchaseProposalId, cancellationToken);
    }

    private IQueryable<PurchaseProposal> HydratedQuery() =>
        _context.PurchaseProposals
            .Include(item => item.Warehouse)
            .Include(item => item.CreatedByUser)
            .Include(item => item.ReviewedByUser)
            .Include(item => item.PurchaseOrders)
            .Include(item => item.Items)
                .ThenInclude(item => item.InstrumentType)
            .Include(item => item.Items)
                .ThenInclude(item => item.Model)
            .Include(item => item.SparePartItems)
                .ThenInclude(item => item.SparePart);
}
