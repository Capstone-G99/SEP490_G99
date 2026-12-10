using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.API.Handlers;

public partial class BusinessInventoryApplicationHandler
{
    public async Task<IActionResult> SparePartIssues(CancellationToken ct)
    {
        var onlyMine = User.IsInRole("REPAIR_TECHNICIAN");
        var workshop = await (from issue in db.SparePartIssues.AsNoTracking()
                join detail in db.RepairDetails on issue.RepairDetailId equals (long?)detail.RepairDetailId
                where issue.Source == SparePartIssue.Workshop
                    && (!onlyMine || detail.RepairOrder.TechnicianId == actor.UserId
                        && (detail.RepairOrder.AssignmentItem == null
                            || detail.RepairOrder.AssignmentItem.Assignment.UnassignedAt == null))
                select new
                {
                    issue.SparePartIssueId, detail.RepairOrderId, detail.RepairDetailId,
                    detail.RepairOrder.TechnicianId, detail.RepairOrder.Status,
                    TechnicianName = detail.RepairOrder.Technician.FullName ?? detail.RepairOrder.Technician.Username,
                    detail.RepairOrder.Instrument.SerialNumber,
                    detail.RepairOrder.Instrument.InventoryNumber,
                    detail.RepairOrder.Instrument.Model.ModelName,
                    detail.RepairOrder.Instrument.Model.Brand.BrandName
                }).ToListAsync(ct);
        var warranty = await (from issue in db.SparePartIssues.AsNoTracking()
                join ticket in db.WarrantyRepairTickets on issue.WarrantyRepairTicketId equals ticket.WarrantyRepairTicketId
                where !onlyMine || ticket.TechnicianId == actor.UserId
                select new
                {
                    issue.SparePartIssueId, ticket.WarrantyRepairTicketId, ticket.TechnicianId,
                    TechnicianName = ticket.Technician.FullName ?? ticket.Technician.Username,
                    ticket.OutboundOrderItem.OutboundOrderId, ticket.OutboundOrderItem.Instrument.SerialNumber,
                    ticket.OutboundOrderItem.Instrument.InventoryNumber,
                    ticket.OutboundOrderItem.Instrument.Model.ModelName,
                    ticket.OutboundOrderItem.Instrument.Model.Brand.BrandName
                }).ToListAsync(ct);
        var byRepair = workshop.ToDictionary(issue => issue.SparePartIssueId);
        var byWarranty = warranty.ToDictionary(issue => issue.SparePartIssueId);
        var ids = byRepair.Keys.Concat(byWarranty.Keys).ToList();
        var issues = await db.SparePartIssues.AsNoTracking().Where(i => ids.Contains(i.SparePartIssueId))
            .Include(i => i.Items).ThenInclude(i => i.SparePart)
            .Include(i => i.Items).ThenInclude(i => i.Allocations).ThenInclude(a => a.Lot)
            .OrderByDescending(i => i.CreatedAt).ToListAsync(ct);
        return Ok(issues.Select(i =>
        {
            var repair = byRepair.GetValueOrDefault(i.SparePartIssueId);
            var ticket = byWarranty.GetValueOrDefault(i.SparePartIssueId);
            var cancelled = i.Status == SparePartIssue.Cancelled || repair?.Status is "CANCELLED" or "REJECTED";
            var returned = i.Items.SelectMany(x => x.Allocations).Any(a => a.ReturnedQuantity > 0);
            return new
            {
                OutboundOrderId = i.SlipCode, OrderCode = i.SlipCode, i.SparePartIssueId,
                RepairOrderId = repair?.RepairOrderId, RepairDetailId = repair?.RepairDetailId,
                OutboundOrderIdRef = ticket?.OutboundOrderId, WarrantyRepairTicketId = ticket?.WarrantyRepairTicketId,
                IsWarrantyRepair = ticket != null, OutboundType = "SPARE_PART", OutboundDate = i.CreatedAt,
                InstrumentSerial = repair?.SerialNumber ?? ticket?.SerialNumber,
                InstrumentInventoryNumber = repair?.InventoryNumber ?? ticket?.InventoryNumber,
                InstrumentModelName = repair?.ModelName ?? ticket?.ModelName,
                InstrumentBrandName = repair?.BrandName ?? ticket?.BrandName,
                TechnicianId = repair?.TechnicianId ?? ticket?.TechnicianId,
                TechnicianName = repair?.TechnicianName ?? ticket?.TechnicianName,
                Status = cancelled ? (returned ? "CANCELLED_PART_RETURNED" : "CANCELLED_PART_WASTED")
                    : i.IssuedAt.HasValue ? "TECHNICIAN_PICKED" : "WAITING_TECHNICIAN_PICKUP",
                Items = i.Items.Select(line => new
                {
                    line.SparePartId, line.RepairPartId, line.SparePart.PartName, line.SparePart.PartCode,
                    Quantity = i.IssuedAt.HasValue ? line.IssuedQuantity : line.RequestedQuantity,
                    UsedQuantity = line.Allocations.Any(a => a.UsedQuantity.HasValue)
                        ? (int?)line.Allocations.Sum(a => a.UsedQuantity ?? 0) : null,
                    ReturnedQuantity = line.Allocations.Sum(a => a.ReturnedQuantity),
                    UnitCost = line.IssuedQuantity > 0 ? line.Allocations.Sum(a => a.Quantity * a.UnitCost) / line.IssuedQuantity : line.SparePart.UnitPrice,
                    ContainerName = line.Allocations.FirstOrDefault()?.Lot?.ContainerName
                })
            };
        }));
    }
}
