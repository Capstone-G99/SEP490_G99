using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed partial class BusinessInventoryRepository
{
    public async Task<Result<BusinessInventoryResponseDto>> UpdateOutboundOrderPricesAsync(long id, UpdateOutboundOrderPricesDto input, CancellationToken ct)
    {
        if (!BusinessAccounting.IsSalesChannel(input.SalesChannel) || input.Items.Any(i => i.Price < 0 || i.Price > 9999999999999999m)
            || input.Items.Select(i => i.OutboundOrderItemId).Distinct().Count() != input.Items.Count)
        {
            return BadRequest("Giá hoặc mô hình bán không hợp lệ.");
        }

        var order = await db.OutboundOrders
            .Include(o => o.Items)
            .SingleOrDefaultAsync(o => o.OutboundOrderId == id, ct);
        if (order is null)
        {
            return NotFound();
        }

        if (order.Status is "PendingDispatch" or "Dispatched" or "Completed" or "Failed" or "Cancelled")
        {
            return Conflict("Đơn đã chốt giá.");
        }

        if (input.Items.Any(i => !order.Items.Any(x => x.OutboundOrderItemId == i.OutboundOrderItemId && !x.ReplacedByItemId.HasValue)))
        {
            return BadRequest("Sản phẩm không thuộc đơn đang soạn.");
        }

        order.SalesChannel = input.SalesChannel;
        order.Revision++;
        foreach (var item in input.Items)
        {
            order.Items.Single(i => i.OutboundOrderItemId == item.OutboundOrderItemId).SalePrice = item.Price;
        }

        await db.SaveChangesAsync(ct);
        return Ok();
    }

    public async Task<Result<BusinessInventoryResponseDto>> GetPartGroupsAsync(CancellationToken ct)
    {
        var parts = await db.SpareParts.AsNoTracking().ToListAsync(ct);
        var lots = await db.SparePartLots.AsNoTracking().ToListAsync(ct);
        return Ok(parts.Select(p => new
        {
            p.SparePartId,
            p.PartCode,
            p.PartName,
            p.Unit,
            p.StockQuantity,
            UnreconciledQuantity = p.StockQuantity - lots
                .Where(l => l.SparePartId == p.SparePartId)
                .Sum(l => l.RemainingQuantity),
            Prices = lots
                .Where(l => l.SparePartId == p.SparePartId && l.RemainingQuantity > 0)
                .GroupBy(l => l.UnitCost)
                .OrderBy(g => g.Key)
                .Select(g => new
                {
                    UnitCost = g.Key,
                    Containers = g.Count(),
                    Quantity = g.Sum(l => l.RemainingQuantity),
                    Lots = g
                        .OrderBy(l => l.RemainingQuantity)
                        .ThenBy(l => l.ReceivedAt)
                        .Select(l => new
                    {
                        l.SparePartLotId,
                        l.ContainerName,
                        l.LocationId,
                        l.RemainingQuantity,
                        l.ReceivedAt
                    })
                })
        }));
    }

    public async Task<Result<BusinessInventoryResponseDto>> GetPartRecommendationsAsync(long id, int quantity, CancellationToken ct)
    {
        var lots = await db.SparePartLots
            .AsNoTracking()
            .Where(l => l.SparePartId == id && l.RemainingQuantity > 0)
            .OrderBy(l => l.UnitCost)
                .ThenBy(l => l.RemainingQuantity)
                .ThenBy(l => l.ReceivedAt)
                .ThenBy(l => l.SparePartLotId)
                .ToListAsync(ct);
        var remaining = quantity;
        var picks = new List<object>();
        decimal cost = 0;
        foreach (var lot in lots)
        {
            var take = Math.Min(remaining, lot.RemainingQuantity);
            if (take == 0)
            {
                break;
            }

            picks.Add(new
            {
                lot.SparePartLotId,
                lot.ContainerName,
                lot.LocationId,
                Quantity = take,
                lot.UnitCost
            });
            cost += take * lot.UnitCost;
            remaining -= take;
        }
        return Ok(new
        {
            Picks = picks,
            EstimatedCost = cost,
            MissingQuantity = remaining
        });
    }
}
