using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class RepairAccessRepository(PianoBeautyDbContext db) : IRepairAccessRepository
{
    public Task<RepairOrder?> FindOrderAsync(RepairTarget target, long id, CancellationToken ct)
    {
        var orders = target switch
        {
            RepairTarget.Order => db.RepairOrders.Where(order => order.RepairOrderId == id),
            RepairTarget.Detail => db.RepairDetails
                .Where(detail => detail.RepairDetailId == id)
                .Select(detail => detail.RepairOrder),
            RepairTarget.Part => db.RepairParts
                .Where(part => part.RepairPartId == id)
                .Select(part => part.RepairDetail.RepairOrder),
            _ => throw new ArgumentOutOfRangeException(nameof(target))
        };

        return orders
            .AsNoTracking()
            .Include(order => order.AssignmentItem)
                .ThenInclude(item => item!.Assignment)
            .SingleOrDefaultAsync(ct);
    }
}
