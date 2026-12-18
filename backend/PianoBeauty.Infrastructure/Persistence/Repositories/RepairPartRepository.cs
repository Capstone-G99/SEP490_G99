using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class RepairPartRepository : IRepairPartRepository
{
    private readonly PianoBeautyDbContext _context;

    public RepairPartRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<IReadOnlyList<RepairPart>> GetAllAsync(
        long? repairDetailId = null,
        long? repairOrderId = null,
        long? instrumentId = null,
        CancellationToken cancellationToken = default)
    {
        var query = BuildPartQuery(asNoTracking: true);

        if (repairDetailId.HasValue)
        {
            query = query.Where(part => part.RepairDetailId == repairDetailId.Value);
        }

        if (repairOrderId.HasValue)
        {
            query = query.Where(part => part.RepairDetail.RepairOrderId == repairOrderId.Value);
        }

        if (instrumentId.HasValue)
        {
            query = query.Where(part => part.RepairDetail.RepairOrder.InstrumentId == instrumentId.Value);
        }

        return await query
            .OrderBy(part => part.CreatedAt)
            .ThenBy(part => part.RepairPartId)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<RepairPart>> GetByRepairOrderIdsAsync(
        IReadOnlyCollection<long> repairOrderIds,
        CancellationToken cancellationToken = default)
    {
        if (repairOrderIds.Count == 0)
        {
            return [];
        }

        return await BuildPartQuery(asNoTracking: true)
                    .Where(part => repairOrderIds.Contains(part.RepairDetail.RepairOrderId))
                    .OrderBy(part => part.CreatedAt)
                    .ThenBy(part => part.RepairPartId)
                    .ToListAsync(cancellationToken);
    }

    public Task<RepairPart?> GetByIdAsync(
        long repairPartId,
        CancellationToken cancellationToken = default)
    {
        return BuildPartQuery(asNoTracking: false)
            .SingleOrDefaultAsync(part => part.RepairPartId == repairPartId, cancellationToken);
    }

    public async Task<RepairPart> AddAndRecalculateAsync(
        RepairPart repairPart,
        CancellationToken cancellationToken = default)
    {
        var executionStrategy = _context.Database.CreateExecutionStrategy();

        await executionStrategy.ExecuteAsync(async () =>
        {
            await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);

            try
            {
                var detail = await GetRepairDetailGraphAsync(
                    repairPart.RepairDetailId,
                    cancellationToken);
                if (detail is null)
                {
                    throw new InvalidOperationException("Không tìm thấy repair detail");
                }

                repairPart.RepairDetail = detail;
                var now = DateTime.UtcNow;
                repairPart.CreatedAt = now;
                repairPart.UpdatedAt = now;

                _context.RepairParts.Add(repairPart);
                await _context.SaveChangesAsync(cancellationToken);

                await RecalculateInstrumentCostAsync(
                    detail.RepairOrder.InstrumentId,
                    cancellationToken);
                await _context.SaveChangesAsync(cancellationToken);
                await transaction.CommitAsync(cancellationToken);
            }
            catch
            {
                await transaction.RollbackAsync(cancellationToken);
                throw;
            }
        });

        return repairPart;
    }

    public async Task UpdateAndRecalculateAsync(
        RepairPart repairPart,
        CancellationToken cancellationToken = default)
    {
        var executionStrategy = _context.Database.CreateExecutionStrategy();

        await executionStrategy.ExecuteAsync(async () =>
        {
            await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);

            try
            {
                var detail = await GetRepairDetailGraphAsync(
                    repairPart.RepairDetailId,
                    cancellationToken);
                if (detail is null)
                {
                    throw new InvalidOperationException("Không tìm thấy repair detail");
                }

                repairPart.RepairDetail = detail;
                repairPart.UpdatedAt = DateTime.UtcNow;
                _context.RepairParts.Update(repairPart);
                await _context.SaveChangesAsync(cancellationToken);

                await RecalculateInstrumentCostAsync(
                    detail.RepairOrder.InstrumentId,
                    cancellationToken);
                await _context.SaveChangesAsync(cancellationToken);
                await transaction.CommitAsync(cancellationToken);
            }
            catch
            {
                await transaction.RollbackAsync(cancellationToken);
                throw;
            }
        });
    }

    public async Task<RepairCostCalculation?> GetCostByRepairOrderIdAsync(
        long repairOrderId,
        CancellationToken cancellationToken = default)
    {
        var order = await _context.RepairOrders
            .AsNoTracking()
            .SingleOrDefaultAsync(order => order.RepairOrderId == repairOrderId, cancellationToken);
        if (order is null)
        {
            return null;
        }

        var purchasePrice = await _context.Instruments
            .Where(instrument => instrument.InstrumentId == order.InstrumentId)
            .Select(instrument => (decimal?)instrument.PurchasePrice)
            .SingleOrDefaultAsync(cancellationToken) ?? 0m;

        var repairOrderPartsCost = await _context.RepairParts
            .Where(part => part.RepairDetail.RepairOrderId == repairOrderId)
            .Select(part => (decimal?)part.TotalCost)
            .SumAsync(cancellationToken) ?? 0m;

        var totalRepairPartsCost = await InventoryValuation.SpentRepairCostAsync(_context, order.InstrumentId, cancellationToken);

        return CreateCalculation(
            order.InstrumentId,
            repairOrderId,
            purchasePrice,
            repairOrderPartsCost,
            totalRepairPartsCost,
            await _context.Instruments
                .Where(i => i.InstrumentId == order.InstrumentId)
                .Select(i => i.CostBasisAdjustment)
                .SingleAsync(cancellationToken));
    }

    public async Task<RepairCostCalculation?> GetCostByInstrumentIdAsync(
        long instrumentId,
        CancellationToken cancellationToken = default)
    {
        var purchasePrice = await _context.Instruments
            .Where(instrument => instrument.InstrumentId == instrumentId)
            .Select(instrument => (decimal?)instrument.PurchasePrice)
            .SingleOrDefaultAsync(cancellationToken);
        if (!purchasePrice.HasValue)
        {
            return null;
        }

        var totalRepairPartsCost = await InventoryValuation.SpentRepairCostAsync(_context, instrumentId, cancellationToken);

        return CreateCalculation(
            instrumentId,
            repairOrderId: null,
            purchasePrice.Value,
            repairOrderPartsCost: null,
            totalRepairPartsCost,
            await _context.Instruments
                .Where(i => i.InstrumentId == instrumentId)
                .Select(i => i.CostBasisAdjustment)
                .SingleAsync(cancellationToken));
    }

    private IQueryable<RepairPart> BuildPartQuery(bool asNoTracking)
    {
        var query = _context.RepairParts
            .Include(part => part.RepairDetail)
            .ThenInclude(detail => detail.RepairOrder)
            .AsQueryable();

        return asNoTracking ? query.AsNoTracking() : query;
    }

    private Task<RepairDetail?> GetRepairDetailGraphAsync(
        long repairDetailId,
        CancellationToken cancellationToken)
    {
        return _context.RepairDetails
            .Include(detail => detail.RepairOrder)
            .ThenInclude(order => order.Instrument)
            .SingleOrDefaultAsync(detail => detail.RepairDetailId == repairDetailId, cancellationToken);
    }

    private async Task RecalculateInstrumentCostAsync(
        long instrumentId,
        CancellationToken cancellationToken)
    {
        var instrument = await _context.Instruments
            .SingleAsync(item => item.InstrumentId == instrumentId, cancellationToken);

        var totalRepairPartsCost = await InventoryValuation.SpentRepairCostAsync(_context, instrumentId, cancellationToken);

        instrument.CurrentCostPrice = decimal.Round(
            instrument.PurchasePrice + instrument.CostBasisAdjustment + totalRepairPartsCost,
            2,
            MidpointRounding.AwayFromZero);
        instrument.UpdatedAt = DateTime.UtcNow;
    }

    private static RepairCostCalculation CreateCalculation(
        long instrumentId,
        long? repairOrderId,
        decimal purchasePrice,
        decimal? repairOrderPartsCost,
        decimal totalRepairPartsCost,
        decimal costBasisAdjustment = 0)
    {
        return new RepairCostCalculation(
            instrumentId,
            repairOrderId,
            purchasePrice,
            repairOrderPartsCost,
            totalRepairPartsCost,
            decimal.Round(
                purchasePrice + costBasisAdjustment + totalRepairPartsCost,
                2,
                MidpointRounding.AwayFromZero));
    }
}
