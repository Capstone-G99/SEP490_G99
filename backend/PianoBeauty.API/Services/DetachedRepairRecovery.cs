using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.Services;

// Repairs historical rows created by the old Sale removal flow. Restrict recovery
// to its explicit audit note rather than guessing from instrument IDs or dates.
public sealed class DetachedRepairRecovery(PianoBeautyDbContext db, IRepairPartRepository parts)
{
    public async Task<int> RunAsync(CancellationToken ct = default)
    {
        var repairs = await db.RepairOrders
            .Include(repair => repair.Instrument)
            .Where(repair => repair.Notes != null
                && repair.Notes.Contains("Tiếp tục kiểm định độc lập sau khi Sale xóa đàn khỏi đơn bàn giao ")
                && !repair.Notes.Contains(RepairCancellation.CancelledMarker))
            .ToListAsync(ct);
        var count = 0;
        foreach (var repair in repairs)
        {
            var match = Regex.Matches(repair.Notes!,
                @"Tiếp tục kiểm định độc lập sau khi Sale xóa đàn khỏi đơn bàn giao ([^\r\n]+)\.")
                .LastOrDefault();
            if (match == null)
            {
                continue;
            }

            var code = match.Groups[1].Value.Trim();
            var outbound = await db.OutboundOrders
                .Include(order => order.Items)
                .SingleOrDefaultAsync(order => order.OrderCode == code, ct);
            if (outbound == null)
            {
                continue;
            }
            // Sale may have added the instrument back since its earlier removal.
            if (outbound.Items.Any(item => item.InstrumentId == repair.InstrumentId
                && item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true))
            {
                continue;
            }

            var item = outbound.Items.FirstOrDefault(row => row.InstrumentId == repair.InstrumentId);
            if (item != null && (item.WasIssued || item.ReplacedByItemId.HasValue
                || (item.RepairOrderId.HasValue && item.RepairOrderId != repair.RepairOrderId)))
            {
                continue;
            }

            var linkedElsewhere = await db.OutboundOrderItems.AnyAsync(row => row.RepairOrderId == repair.RepairOrderId
                            && row.OutboundOrderId != outbound.OutboundOrderId, ct);
            if (linkedElsewhere)
            {
                continue;
            }

            if (item == null)
            {
                if (!repair.Instrument.LocationId.HasValue)
                {
                    continue;
                }

                item = new OutboundOrderItem
                {
                    InstrumentId = repair.InstrumentId,
                    FromLocationId = repair.Instrument.LocationId.Value,
                    RepairOrderId = repair.RepairOrderId,
                    CostPrice = repair.Instrument.CurrentCostPrice
                };
                outbound.Items.Add(item);
            }
            item.RepairOrderId = repair.RepairOrderId;
            if (item.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true)
            {
                item.Notes = $"{item.Notes}\n[REMOVED_FROM_HANDOVER]\n[RELEASED_FROM_HANDOVER]";
            }

            await RepairCancellation.ApplyAsync(
                repair,
                            $"Hiệu chỉnh đơn sửa bị tách khi Sale bỏ sản phẩm khỏi đơn bàn giao {code}.",
                                parts,
                                ct);
            count++;
        }
        if (count > 0)
        {
            await db.SaveChangesAsync(ct);
        }

        return count;
    }
}
