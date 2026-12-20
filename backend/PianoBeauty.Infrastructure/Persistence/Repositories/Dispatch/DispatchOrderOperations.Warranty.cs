using DispatchResult = PianoBeauty.Application.Common.Models.Result<PianoBeauty.Application.Features.Inventory.DTOs.DispatchOrderResponseDto>;
using System.Data;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;

using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

internal sealed partial class DispatchOrderOperations
{
    private IQueryable<WarrantyRepairTicket> WarrantyTickets()
    {
        return db.WarrantyRepairTickets
            .AsNoTracking()
        .Include(t => t.OutboundOrderItem)
            .Include(t => t.Technician)
        .Include(t => t.Issue)
            .ThenInclude(i => i!.Items)
            .ThenInclude(i => i.SparePart)
        .Include(t => t.Issue)
            .ThenInclude(i => i!.Items)
            .ThenInclude(i => i.Allocations);
    }

    private static object WarrantyView(WarrantyRepairTicket ticket)
    {
        return new
        {
            Id = ticket.WarrantyRepairTicketId,
            ticket.TicketCode,
            ticket.OutboundOrderItem.InstrumentId,
            ticket.TechnicianId,
            TechnicianName = ticket.Technician.FullName ?? ticket.Technician.Username,
            ticket.IssueDescription,
            ticket.Status,
            ticket.RequestedByUserId,
            ticket.RequestedAt,
            ticket.Result,
            ticket.ReportedAt,
            Parts = ticket.Issue?.Items.Select(item => new
            {
                item.SparePartId,
                item.SparePart.PartName,
                item.SparePart.PartCode,
                item.SparePart.Unit,
                Quantity = item.IssuedQuantity,
                Allocations = item.Allocations.Select(a => new { LotId = a.SparePartLotId, a.Quantity, a.UnitCost })
            })
        };
    }

    public async Task<DispatchResult> CreateWarranty(long id, CreateDispatchWarrantyDto input, CancellationToken ct)
    {
        if (actor.UserId is null)
        {
            return Unauthorized();
        }

        if (string.IsNullOrWhiteSpace(input.IssueDescription) || input.IssueDescription.Length > 2000
                    || input.IssueDescription.Contains(":WARRANTY]", StringComparison.Ordinal))
        {
            return BadRequest("Nhập mô tả sự cố, tối đa 2000 ký tự.");
        }

        var instrumentIds = input.InstrumentIds ?? (input.InstrumentId > 0 ? new[] { input.InstrumentId } : Array.Empty<long>());
        if (instrumentIds.Count == 0 || instrumentIds.Any(instrumentId => instrumentId <= 0)
            || instrumentIds.Distinct().Count() != instrumentIds.Count)
        {
            return BadRequest("Chọn ít nhất một đàn hợp lệ và không trùng lặp.");
        }

        DispatchResult? failure = null;
        try
        {
            await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
            {
                await using var tx = await db.Database.BeginTransactionAsync(ct);
                db.ChangeTracker.Clear();
                var dispatch = await Query().SingleOrDefaultAsync(d => d.DispatchOrderId == id, ct);
                if (dispatch == null)
                {
                    failure = NotFound();
                    return;
                }
                if (dispatch.Revision != input.Revision)
                {
                    failure = Conflict("Đơn đã thay đổi. Vui lòng tải lại.");
                    return;
                }
                if (dispatch.Status != "Delivered")
                {
                    failure = Conflict("Chỉ bảo hành đàn trong đơn đã hoàn thành.");
                    return;
                }
                var items = dispatch.OutboundOrder.Items
                    .Where(i => instrumentIds.Contains(i.InstrumentId)
                    && !i.ReplacedByItemId.HasValue && (i.WasIssued || i.Status == "pass")
                    && i.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true
                    && i.Notes?.Contains("[CUSTOMER_RETURN_RECEIVED]", StringComparison.Ordinal) != true)
                        .ToList();
                var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7));
                if (items.Count != instrumentIds.Count || items.Any(item => item.Instrument.WarrantyExpirationDate is not { } expiry || expiry < today))
                {
                    failure = Conflict("Đàn không thuộc đơn, đã hoàn về kho hoặc đã hết hạn bảo hành.");
                    return;
                }
                var technician = await db.Users
                    .Include(u => u.Role)
                    .SingleOrDefaultAsync(u => u.UserId == input.TechnicianId, ct);
                if (technician?.IsActive != true || technician.Role.RoleCode is not "REPAIR_TECHNICIAN")
                {
                    failure = BadRequest("Chọn kỹ thuật viên đang hoạt động.");
                    return;
                }
                var itemIds = items.Select(item => item.OutboundOrderItemId).ToList();
                if (await db.WarrantyRepairTickets.AnyAsync(t => itemIds.Contains(t.OutboundOrderItemId)
                    && t.Status == "Assigned", ct))
                {
                    failure = Conflict("Một đàn đã có yêu cầu bảo hành đang xử lý.");
                    return;
                }
                var requestedAt = DateTime.UtcNow;
                foreach (var item in items)
                {
                    var ticket = new WarrantyRepairTicket
                    {
                        OutboundOrderItemId = item.OutboundOrderItemId,
                        TechnicianId = input.TechnicianId,
                        IssueDescription = input.IssueDescription.Trim(),
                        RequestedByUserId = actor.UserId.Value,
                        RequestedAt = requestedAt
                    };
                    ticket.TicketCode = PianoBeauty.Domain.BusinessDocumentCode.Create("BH");
                    db.WarrantyRepairTickets.Add(ticket);
                }
                dispatch.Revision++;
                dispatch.UpdatedAt = DateTime.UtcNow;
                dispatch.OutboundOrder.Revision++;
                dispatch.OutboundOrder.UpdatedAt = dispatch.UpdatedAt;
                await db.SaveChangesAsync(ct);
                await tx.CommitAsync(ct);
            });
        }
        catch (DbUpdateConcurrencyException) { return Conflict("Dữ liệu đã thay đổi. Vui lòng tải lại."); }
        return failure ?? Ok(new
        {
            success = true
        });
    }

    public async Task<DispatchResult> ReportWarranty(
        long id,
        string requestId,
        ReportDispatchWarrantyDto input,
        CancellationToken ct)
    {
        if (actor.UserId is null)
        {
            return Unauthorized();
        }

        if (input.Result is not ("Repaired" or "Unrepairable"))
        {
            return BadRequest("Chọn kết quả sửa được hoặc không sửa được.");
        }

        var parts = input.Parts ?? [];
        if ((input.Result == "Unrepairable" && parts.Count > 0) || parts.Any(p => p.Quantity <= 0)
            || parts.Select(p => p.SparePartId).Distinct().Count() != parts.Count)
        {
            return BadRequest("Danh sách linh kiện không hợp lệ hoặc bị trùng.");
        }

        DispatchResult? failure = null;
        try
        {
            await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
            {
                await using var tx = db.Database.IsRelational()
                    ? await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct)
                    : await db.Database.BeginTransactionAsync(ct);
                db.ChangeTracker.Clear();
                var dispatch = await Query().SingleOrDefaultAsync(d => d.DispatchOrderId == id, ct);
                if (dispatch == null)
                {
                    failure = NotFound();
                    return;
                }
                if (dispatch.Revision != input.Revision)
                {
                    failure = Conflict("Đơn đã thay đổi. Vui lòng tải lại.");
                    return;
                }
                var ticket = await db.WarrantyRepairTickets.SingleOrDefaultAsync(t => t.WarrantyRepairTicketId == requestId
                    && t.OutboundOrderItem.OutboundOrderId == dispatch.OutboundOrderId, ct);
                if (ticket == null)
                {
                    failure = NotFound();
                    return;
                }
                if (ticket.TechnicianId != actor.UserId)
                {
                    failure = Forbid();
                    return;
                }
                if (ticket.Status != "Assigned")
                {
                    failure = Conflict("Yêu cầu đã có kết quả.");
                    return;
                }
                if (!dispatch.OutboundOrder.Items.Any(i => i.OutboundOrderItemId == ticket.OutboundOrderItemId
                    && !i.ReplacedByItemId.HasValue && i.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true
                    && i.Notes?.Contains("[CUSTOMER_RETURN_RECEIVED]", StringComparison.Ordinal) != true))
                {
                    failure = Conflict("Đàn đã hoàn về kho hoặc không còn thuộc đơn.");
                    return;
                }
                var now = DateTime.UtcNow;
                var issue = new SparePartIssue
                {
                    SlipCode = $"XK-{ticket.TicketCode}",
                    Source = SparePartIssue.Warranty,
                    Status = SparePartIssue.Closed,
                    WarrantyRepairTicketId = ticket.WarrantyRepairTicketId,
                    CreatedByUserId = actor.UserId,
                    IssuedByUserId = actor.UserId,
                    TechnicianId = ticket.TechnicianId,
                    CreatedAt = now,
                    IssuedAt = now
                };
                foreach (var entry in parts.OrderBy(p => p.SparePartId))
                {
                    var part = await db.SpareParts.SingleOrDefaultAsync(p => p.SparePartId == entry.SparePartId, ct);
                    if (part == null || part.StockQuantity < entry.Quantity)
                    {
                        failure = Conflict("Linh kiện không tồn tại hoặc không đủ tồn kho.");
                        return;
                    }
                    var lots = await db.SparePartLots
                        .Where(l => l.SparePartId == entry.SparePartId && l.RemainingQuantity > 0)
                        .OrderBy(l => l.ReceivedAt)
                            .ThenBy(l => l.SparePartLotId)
                            .ToListAsync(ct);
                    if (lots.Sum(l => (long)l.RemainingQuantity) > part.StockQuantity)
                    {
                        failure = Conflict("Tồn kho linh kiện và tồn theo lô chưa khớp.");
                        return;
                    }
                    var remaining = entry.Quantity;
                    var line = new SparePartIssueItem
                    {
                        SparePartId = part.SparePartId,
                        RequestedQuantity = entry.Quantity,
                        IssuedQuantity = entry.Quantity
                    };
                    foreach (var lot in lots)
                    {
                        var take = Math.Min(remaining, lot.RemainingQuantity);
                        if (take == 0)
                        {
                            break;
                        }

                        lot.RemainingQuantity -= take;
                        lot.Revision++;
                        remaining -= take;
                        line.Allocations.Add(new SparePartIssueAllocation
                        {
                            SparePartLotId = lot.SparePartLotId,
                            LocationId = lot.LocationId,
                            Quantity = take,
                            UsedQuantity = take,
                            UnitCost = lot.UnitCost
                        });
                    }
                    if (remaining > 0)
                    {
                        line.Allocations.Add(new SparePartIssueAllocation
                        {
                            LocationId = part.LocationId,
                            Quantity = remaining,
                            UsedQuantity = remaining,
                            UnitCost = part.UnitPrice
                        });
                    }

                    var before = part.StockQuantity;
                    part.StockQuantity -= entry.Quantity;
                    part.UpdatedAt = DateTime.UtcNow;
                    issue.Items.Add(line);
                    db.BusinessAuditEntries.Add(new BusinessAuditEntry
                    {
                        EntityType = "SparePart",
                        EntityId = part.SparePartId,
                        Action = "WarrantyUsed",
                        BeforeValue = $"stock={before}",
                        AfterValue = $"stock={part.StockQuantity}; quantity={entry.Quantity}; dispatch={id}; warranty={requestId}",
                        PerformedBy = actor.UserId.Value
                    });
                }
                if (issue.Items.Count > 0)
                {
                    db.SparePartIssues.Add(issue);
                }

                ticket.Status = "Completed";
                ticket.Result = input.Result;
                ticket.ReportedAt = now;
                ticket.Revision++;
                dispatch.Revision++;
                dispatch.UpdatedAt = DateTime.UtcNow;
                dispatch.OutboundOrder.Revision++;
                dispatch.OutboundOrder.UpdatedAt = dispatch.UpdatedAt;
                await db.SaveChangesAsync(ct);
                await tx.CommitAsync(ct);
            });
        }
        catch (DbUpdateConcurrencyException) { return Conflict("Đơn hoặc tồn kho đã thay đổi. Vui lòng tải lại."); }
        return failure ?? Ok(new
        {
            success = true
        });
    }
}
