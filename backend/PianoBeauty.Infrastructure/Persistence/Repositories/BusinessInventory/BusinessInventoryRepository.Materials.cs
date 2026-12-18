using System.Data;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed partial class BusinessInventoryRepository
{
    public async Task<Result<BusinessInventoryResponseDto>> GetRepairMaterialRequestsAsync(CancellationToken ct)
    {
        return Ok(await db.RepairOrders
            .AsNoTracking()
        .Where(o => o.Status == "APPROVED" && !o.IsMaterialsIssued)
            .Select(o => new
        {
            o.RepairOrderId,
            o.Instrument.InventoryNumber,
            Parts = db.RepairParts
                .Where(p => p.RepairDetail.RepairOrderId == o.RepairOrderId && p.SparePartId != null && !db.RepairMaterialAllocations.Any(a => a.RepairPartId == p.RepairPartId))
                .Select(p => new { p.SparePartId, p.PartName, p.Quantity })
                    .ToList()
        })
            .ToListAsync(ct));
    }

    public async Task<Result<BusinessInventoryResponseDto>> IssueRepairMaterialsAsync(
        long id,
        IssueRepairMaterialsDto? input,
        bool isTechnician,
        CancellationToken ct)
    {
        var overrideReason = input?.OverrideReason?.Trim();
        if (overrideReason != null && (overrideReason.Length is 0 or > 300 || input?.Picks is not { Count: > 0 }))
        {
            return BadRequest("Lý do đổi thùng hoặc số lượng phải có từ 1 đến 300 ký tự và đi kèm thùng đã chọn.");
        }

        Result<BusinessInventoryResponseDto>? failure = null;
        try
        {
            await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
            {
                failure = null;
                db.ChangeTracker.Clear();
                await using var tx = db.Database.IsRelational()
                    ? await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct)
                    : await db.Database.BeginTransactionAsync(ct);
                var order = await db.RepairOrders
                    .Include(o => o.AssignmentItem)
                    .ThenInclude(item => item!.Assignment)
                    .SingleOrDefaultAsync(o => o.RepairOrderId == id, ct);
                if (order is null)
                {
                    failure = NotFound();
                    return;
                }
                if (isTechnician && !order.IsAssignedTo(actor.UserId))
                {
                    failure = Forbid();
                    return;
                }
                if (order.IsOverdue(DateTime.UtcNow))
                {
                    failure = Conflict(RepairOrder.OverdueMessage);
                    return;
                }
                if (order.Status != "APPROVED" || order.IsMaterialsIssued)
                {
                    failure = Conflict("Đơn chưa duyệt hoặc linh kiện đã bàn giao.");
                    return;
                }
                var details = await db.RepairDetails
                    .Where(d => d.RepairOrderId == id)
                    .OrderByDescending(d => d.RepairDetailId)
                    .ToListAsync(ct);
                var activeDetail = details.FirstOrDefault(d => d.Status == "APPROVED") ?? details.FirstOrDefault();

                var parts = await db.RepairParts
                    .Where(p => p.RepairDetail.RepairOrderId == id
                                && (activeDetail == null || p.RepairDetailId == activeDetail.RepairDetailId)
                                && !db.RepairMaterialAllocations.Any(a => a.RepairPartId == p.RepairPartId))
                    .ToListAsync(ct);

                if (isTechnician && activeDetail?.RepairType == "REPAIRABLE"
                    && parts.Any(part => part.SparePartId.HasValue) && input?.Picks is not { Count: > 0 })
                {
                    failure = BadRequest("Vui lòng chọn vị trí và số lượng linh kiện cần lấy.");
                    return;
                }
                if (input?.Picks != null && input.Picks.Any(p => !parts.Any(part => part.SparePartId.HasValue && part.RepairPartId == p.RepairPartId)))
                {
                    failure = BadRequest("Dòng soạn linh kiện không thuộc đợt sửa chữa hiện tại.");
                    return;
                }
                foreach (var part in parts)
                {
                    await InventoryValuation.ConsumeAsync(db, part, ct, input?.Picks, actor.UserId);
                }

                if (overrideReason != null)
                {
                    db.BusinessAuditEntries.Add(new BusinessAuditEntry
                    {
                        EntityType = "RepairOrder",
                        EntityId = id,
                        Action = "RepairMaterialPickOverride",
                        PerformedBy = actor.UserId ?? order.TechnicianId,
                        AfterValue = System.Text.Json.JsonSerializer.Serialize(new { Note = overrideReason })
                    });
                }
                order.IsMaterialsIssued = true;
                order.MaterialsIssuedBy = actor.UserId;
                order.MaterialsIssuedAt = DateTime.UtcNow;
                order.UpdatedAt = DateTime.UtcNow;
                await db.SaveChangesAsync(ct);
                await tx.CommitAsync(ct);
            });
        }
        catch (DbUpdateConcurrencyException)
        {
            return Conflict("Tồn kho linh kiện vừa thay đổi hoặc đơn này đã được người khác lấy linh kiện. Vui lòng tải lại và thử lại.");
        }
        return failure ?? Ok();
    }

    public async Task<Result<BusinessInventoryResponseDto>> GetRepairReviewAsync(long id, CancellationToken ct)
    {
        var order = await db.RepairOrders
            .AsNoTracking()
            .Include(o => o.Instrument)
            .SingleOrDefaultAsync(o => o.RepairOrderId == id, ct);
        if (order is null)
        {
            return NotFound();
        }

        var partsEstimate = await db.RepairParts
            .Where(p => p.RepairDetail.RepairOrderId == id)
            .SumAsync(p => (decimal?)p.TotalCost, ct) ?? 0;
        var assessment = await db.InstrumentAssessments
            .Where(a => a.RepairOrderId == id)
            .OrderByDescending(a => a.CreatedAt)
            .FirstOrDefaultAsync(ct);
        var estimate = Math.Max(partsEstimate, assessment?.EstimatedCost ?? 0);
        await InstrumentSellingPrices.ApplyAsync(db, [order.Instrument], ct);
        var sellingPrice = order.Instrument.SellingPrice;
        return Ok(new
        {
            EstimatedCost = estimate,
            PartsCost = partsEstimate,
            SellingPrice = sellingPrice,
            MissingSellingPrice = sellingPrice == null,
            CostWarning = sellingPrice.HasValue && estimate > sellingPrice
        });
    }

    public async Task<Result<BusinessInventoryResponseDto>> ApproveOrderIncidentsAsync(long id, CancellationToken ct)
    {
        Result<BusinessInventoryResponseDto>? failure = null;
        await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            await using var tx = await db.Database.BeginTransactionAsync(ct);
            var order = await db.OutboundOrders
                .Include(o => o.Items)
                .ThenInclude(i => i.Instrument)
                .SingleOrDefaultAsync(o => o.OutboundOrderId == id, ct);
            if (order is null)
            {
                failure = NotFound();
                return;
            }
            if (order.Status != "Inspected")
            {
                failure = Conflict("Đơn chưa có báo cáo kiểm xuất.");
                return;
            }
            foreach (var item in order.Items.Where(i => !i.ReplacedByItemId.HasValue && !i.InventoryTransactionId.HasValue))
            {
                var lost = InventoryLifecycle.IsLostReport(item.Status);
                var damaged = InventoryLifecycle.IsDamageReport(item.Status);
                if (!lost && !damaged)
                {
                    continue;
                }

                if (item.Instrument.Status != "Reserved")
                {
                    failure = Conflict("Nhạc cụ đã thay đổi sau báo cáo.");
                    return;
                }
                var instrument = item.Instrument;
                instrument.Status = lost ? "Lost" : "Out-for-repair";
                if (lost)
                {
                    instrument.LocationId = null;
                }
                else
                {
                    instrument.Condition = "Used";
                }

                instrument.UpdatedAt = DateTime.UtcNow;
                await InventoryValuation.AssignVersionAsync(db, instrument, ct);
                var movement = new InventoryTransaction
                {
                    InstrumentId = instrument.InstrumentId,
                    TransactionType = lost ? "Loss" : "Adjustment",
                    FromLocationId = item.FromLocationId,
                    ToLocationId = instrument.LocationId,
                    ReferenceType = "OutboundOrder",
                    ReferenceId = id,
                    PerformedBy = actor.UserId!.Value,
                    TransactionDate = DateTime.UtcNow,
                    Notes = item.Notes ?? "Owner duyệt sự cố kiểm xuất"
                };
                db.InventoryTransactions.Add(movement);
                item.InventoryTransaction = movement;
            }
            order.Revision++;
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        });
        return failure ?? Ok();
    }

    public async Task<Result<BusinessInventoryResponseDto>> GetRepairMaterialsAsync(long? repairOrderId, bool isTechnician, CancellationToken ct)
    {
        var onlyMine = isTechnician;
        // Materialize as List so EF parameter extraction does not bind the
        // array Contains call through the .NET 10 ReadOnlySpan overload.
        var closedStatuses = RepairOrder.ClosedStatuses.ToList();
        return Ok(await db.RepairMaterialAllocations
            .AsNoTracking()
            .Where(a => (!onlyMine || a.RepairPart.RepairDetail.RepairOrder.TechnicianId == actor.UserId
                && (a.RepairPart.RepairDetail.RepairOrder.AssignmentItem == null
                    || a.RepairPart.RepairDetail.RepairOrder.AssignmentItem.Assignment.UnassignedAt == null
                    || closedStatuses.Contains(a.RepairPart.RepairDetail.RepairOrder.Status)))
                && (!repairOrderId.HasValue || a.RepairPart.RepairDetail.RepairOrderId == repairOrderId))
            .Select(a => new
            {
                a.RepairMaterialAllocationId,
                a.RepairPartId,
                a.RepairPart.RepairDetailId,
                a.RepairPart.RepairDetail.RepairOrderId,
                a.SparePartLotId,
                a.Lot.SparePartId,
                a.Lot.LocationId,
                a.Lot.ReceivingQuantityEntryId,
                LocationName = db.WarehouseLocations
                    .Where(l => l.LocationId == a.Lot.LocationId)
                    .Select(l => l.LocationName)
                    .FirstOrDefault(),
                LocationCode = db.WarehouseLocations
                    .Where(l => l.LocationId == a.Lot.LocationId)
                    .Select(l => l.LocationCode)
                    .FirstOrDefault(),
                a.Lot.RemainingQuantity,
                a.RepairPart.PartName,
                a.Lot.ContainerName,
                a.Quantity,
                a.UsedQuantity,
                a.ReturnedQuantity,
                a.UnitCost
            })
                .ToListAsync(ct));
    }

    public async Task<Result<BusinessInventoryResponseDto>> GetOnSiteRepairMaterialsAsync(bool isTechnician, CancellationToken ct)
    {
        var onlyMine = isTechnician;
        var dispatches = await db.DispatchOrders
            .AsNoTracking()
            .Include(d => d.OutboundOrder)
                .ThenInclude(o => o.Items)
                .ThenInclude(i => i.Instrument)
                .ThenInclude(i => i.Model)
                .ThenInclude(model => model.Brand)
            .Where(d => d.OutboundOrder.WorkflowData != null && d.OutboundOrder.WorkflowData.Contains("[ON_SITE_REPAIR:"))
            .OrderByDescending(d => d.UpdatedAt)
            .ToListAsync(ct);
        var dispatchIds = dispatches.Select(d => d.DispatchOrderId).ToList();
        var issues = (await OnSiteSparePartIssues
            .Query(db)
            .AsNoTracking()
            .Where(i => i.DispatchOrderId.HasValue && dispatchIds.Contains(i.DispatchOrderId.Value))
                .ToListAsync(ct))
            .ToLookup(i => i.DispatchOrderId);

        var locationIds = new HashSet<long>();
        var parsed = new List<(DispatchOrder Dispatch, System.Text.Json.Nodes.JsonObject Repair, System.Text.Json.Nodes.JsonArray Issued)>();
        foreach (var dispatch in dispatches)
        {
            var current = DispatchOrderCompletionPolicy.ReadSection(dispatch.OutboundOrder.WorkflowData, "ON_SITE_REPAIR");
            var history = DispatchOrderCompletionPolicy.ReadSection(dispatch.OutboundOrder.WorkflowData, "ON_SITE_REPAIR_HISTORY")?["requests"]
                as System.Text.Json.Nodes.JsonArray;
            IEnumerable<System.Text.Json.Nodes.JsonObject> requests = history?.OfType<System.Text.Json.Nodes.JsonObject>() ?? [];
            if (current != null)
            {
                requests = requests.Prepend(current);
            }

            foreach (var request in requests)
            {
                var repair = OnSiteSparePartIssues.WithParts(request, issues[dispatch.DispatchOrderId])!;
                if (repair["stockIssued"]?.ToString() != "true")
                {
                    continue;
                }

                var issued = repair["issuedParts"] as System.Text.Json.Nodes.JsonArray;
                if (issued == null || issued.Count == 0)
                {
                    continue;
                }

                if (onlyMine && repair["staffId"]?.ToString() != actor.UserId?.ToString())
                {
                    continue;
                }

                foreach (var node in issued)
                {
                    if (node?["allocations"] is System.Text.Json.Nodes.JsonArray allocs)
                    {
                        foreach (var alloc in allocs)
                        {
                            if (long.TryParse(alloc?["locationId"]?.ToString(), out var locId))
                            {
                                locationIds.Add(locId);
                            }
                        }
                    }
                }
                parsed.Add((dispatch, repair, issued));
            }
        }

        var locations = locationIds.Count == 0
            ? new Dictionary<long, WarehouseLocation>()
            : await db.WarehouseLocations
                .AsNoTracking()
                .Where(l => locationIds.Contains(l.LocationId))
                .ToDictionaryAsync(l => l.LocationId, ct);

        var lotIds = new HashSet<long>();
        foreach (var (_, _, issued) in parsed)
        {
            foreach (var node in issued)
            {
                if (node?["allocations"] is System.Text.Json.Nodes.JsonArray allocs)
                {
                    foreach (var alloc in allocs)
                    {
                        if (long.TryParse(alloc?["lotId"]?.ToString(), out var lId))
                        {
                            lotIds.Add(lId);
                        }
                    }
                }
            }
        }
        var lots = lotIds.Count == 0
            ? new Dictionary<long, SparePartLot>()
            : await db.SparePartLots
                .AsNoTracking()
                .Where(l => lotIds.Contains(l.SparePartLotId))
                .ToDictionaryAsync(l => l.SparePartLotId, ct);

        var result = parsed
            .Select(entry =>
        {
            var (dispatch, repair, issued) = entry;
            var selectedIds = (repair["instrumentIds"] as System.Text.Json.Nodes.JsonArray)?
                .Select(node => long.TryParse(node?.ToString(), out var value) ? value : 0)
                .Where(value => value > 0)
                    .ToHashSet();
            var selectedInstruments = dispatch.OutboundOrder.Items
                .Where(item => selectedIds == null || selectedIds.Contains(item.InstrumentId))
                .Select(item => new
                {
                    item.InstrumentId,
                    serialNumber = item.Instrument?.SerialNumber,
                    inventoryNumber = item.Instrument?.InventoryNumber,
                    modelName = item.Instrument?.Model?.ModelName,
                    brandName = item.Instrument?.Model?.Brand?.BrandName
                })
                    .ToList();
            var firstItem = selectedInstruments.FirstOrDefault();
            var usageRows = repair["parts"] as System.Text.Json.Nodes.JsonArray;
            var partsReturned = repair["sparePartsReturned"]?.ToString() == "true";
            var slipCode = repair["pickingSlipCode"]?.ToString() ?? $"XK-LK-DSP-{dispatch.OutboundOrderId}";
            long.TryParse(repair["staffId"]?.ToString(), out var staffId);
            var items = issued
                .Select(node =>
            {
                var partIdStr = node?["sparePartId"]?.ToString();
                var partCodeStr = node?["partCode"]?.ToString() ?? "";
                var qty = int.TryParse(node?["quantity"]?.ToString(), out var q) ? q : 1;
                var usage = usageRows?.FirstOrDefault(p =>
                    (partIdStr != null && p?["sparePartId"]?.ToString() == partIdStr)
                    || (!string.IsNullOrEmpty(partCodeStr) && p?["partCode"]?.ToString() == partCodeStr));
                int? usedQty = int.TryParse(usage?["usedQuantity"]?.ToString(), out var uq) ? uq : null;
                int returnedQty = partsReturned && int.TryParse(usage?["surplusQuantity"]?.ToString(), out var sq) ? sq : 0;
                string? containerName = node?["containerName"]?.ToString();
                string? locCode = node?["locationCode"]?.ToString();
                string? locName = node?["locationName"]?.ToString();
                if (node?["allocations"] is System.Text.Json.Nodes.JsonArray allocs)
                {
                    foreach (var alloc in allocs)
                    {
                        if (string.IsNullOrWhiteSpace(containerName))
                        {
                            containerName = alloc?["containerName"]?.ToString();
                            if (string.IsNullOrWhiteSpace(containerName) && long.TryParse(alloc?["lotId"]?.ToString(), out var lId) && lots.TryGetValue(lId, out var lot))
                            {
                                containerName = lot.ContainerName;
                            }
                        }
                        if (long.TryParse(alloc?["locationId"]?.ToString(), out var locId) && locations.TryGetValue(locId, out var loc))
                        {
                            locCode ??= loc.LocationCode;
                            locName ??= loc.LocationName;
                        }
                    }
                }
                decimal.TryParse(node?["unitCost"]?.ToString(), out var unitCost);
                long.TryParse(partIdStr, out var spId);
                return new
                {
                    sparePartId = spId,
                    partCode = partCodeStr,
                    partName = node?["partName"]?.ToString() ?? "",
                    quantity = qty,
                    usedQuantity = usedQty,
                    returnedQuantity = returnedQty,
                    unitCost,
                    containerName = string.IsNullOrWhiteSpace(containerName) ? "Kho phụ tùng" : containerName,
                    locationCode = string.IsNullOrWhiteSpace(locCode) ? "Kho phụ tùng" : locCode,
                    locationName = locName ?? locCode ?? "Kho phụ tùng",
                    note = node?["note"]?.ToString() ?? $"Sửa chữa tận nơi DSP-{dispatch.OutboundOrderId}"
                };
            })
                .ToList();

            return new
            {
                outboundOrderId = slipCode,
                orderCode = slipCode,
                dispatchOrderId = dispatch.DispatchOrderId,
                outboundOrderIdRef = dispatch.OutboundOrderId,
                repairOrderId = dispatch.OutboundOrderId,
                dispatchOrderCode = dispatch.OutboundOrder.OrderCode,
                isDispatchRepair = true,
                outboundType = "SPARE_PART",
                outboundDate = repair["issuedAt"]?.ToString() ?? dispatch.UpdatedAt.ToString("O"),
                instrumentId = firstItem?.InstrumentId,
                instrumentSerial = firstItem?.serialNumber ?? firstItem?.inventoryNumber,
                instruments = selectedInstruments,
                technicianId = staffId > 0 ? (long?)staffId : null,
                technicianName = repair["staffName"]?.ToString() ?? repair["issuedBy"]?.ToString() ?? "Kỹ thuật viên",
                approvedBy = "Hệ thống (Tự động duyệt)",
                status = "TECHNICIAN_PICKED",
                statusLabel = "Repair technician đã lấy hàng",
                onSiteRepairStatus = repair["status"]?.ToString(),
                remarks = $"Xuất kho linh kiện sửa chữa tận nơi cho đơn {dispatch.OutboundOrder.OrderCode}",
                items
            };
        })
            .ToList();

        return Ok(result);
    }

    public async Task<Result<BusinessInventoryResponseDto>> GetSparePartIssuesAsync(bool isTechnician, CancellationToken ct)
    {
        var onlyMine = isTechnician;
        var workshop = await (from issue in db.SparePartIssues.AsNoTracking()
                              join detail in db.RepairDetails on issue.RepairDetailId equals (long?)detail.RepairDetailId
                              where issue.Source == SparePartIssue.Workshop
                                  && (!onlyMine || detail.RepairOrder.TechnicianId == actor.UserId
                                      && (detail.RepairOrder.AssignmentItem == null
                                          || detail.RepairOrder.AssignmentItem.Assignment.UnassignedAt == null))
                              select new
                              {
                                  issue.SparePartIssueId,
                                  detail.RepairOrderId,
                                  detail.RepairDetailId,
                                  detail.RepairOrder.TechnicianId,
                                  detail.RepairOrder.Status,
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
                                  issue.SparePartIssueId,
                                  ticket.WarrantyRepairTicketId,
                                  ticket.TechnicianId,
                                  TechnicianName = ticket.Technician.FullName ?? ticket.Technician.Username,
                                  ticket.OutboundOrderItem.OutboundOrderId,
                                  ticket.OutboundOrderItem.Instrument.SerialNumber,
                                  ticket.OutboundOrderItem.Instrument.InventoryNumber,
                                  ticket.OutboundOrderItem.Instrument.Model.ModelName,
                                  ticket.OutboundOrderItem.Instrument.Model.Brand.BrandName
                              }).ToListAsync(ct);
        var byRepair = workshop.ToDictionary(issue => issue.SparePartIssueId);
        var byWarranty = warranty.ToDictionary(issue => issue.SparePartIssueId);
        var ids = byRepair.Keys.Concat(byWarranty.Keys).ToList();
        var issues = await db.SparePartIssues
            .AsNoTracking()
            .Where(i => ids.Contains(i.SparePartIssueId))
            .Include(i => i.Items)
                .ThenInclude(i => i.SparePart)
            .Include(i => i.Items)
                .ThenInclude(i => i.Allocations)
                .ThenInclude(a => a.Lot)
            .OrderByDescending(i => i.CreatedAt)
                .ToListAsync(ct);
        return Ok(issues.Select(i =>
        {
            var repair = byRepair.GetValueOrDefault(i.SparePartIssueId);
            var ticket = byWarranty.GetValueOrDefault(i.SparePartIssueId);
            var cancelled = i.Status == SparePartIssue.Cancelled || repair?.Status is "CANCELLED" or "REJECTED";
            var returned = i.Items.SelectMany(x => x.Allocations).Any(a => a.ReturnedQuantity > 0);
            return new
            {
                OutboundOrderId = i.SlipCode,
                OrderCode = i.SlipCode,
                i.SparePartIssueId,
                RepairOrderId = repair?.RepairOrderId,
                RepairDetailId = repair?.RepairDetailId,
                OutboundOrderIdRef = ticket?.OutboundOrderId,
                WarrantyRepairTicketId = ticket?.WarrantyRepairTicketId,
                IsWarrantyRepair = ticket != null,
                OutboundType = "SPARE_PART",
                OutboundDate = i.CreatedAt,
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
                    line.SparePartId,
                    line.RepairPartId,
                    line.SparePart.PartName,
                    line.SparePart.PartCode,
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

    public async Task<Result<BusinessInventoryResponseDto>> UpdateRepairMaterialUsageAsync(
        long id,
        UpdateMaterialUsageDto input,
        bool isTechnician,
        CancellationToken ct)
    {
        Result<BusinessInventoryResponseDto>? failure = null;
        await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            await using var tx = await db.Database.BeginTransactionAsync(ct);
            var allocation = await db.RepairMaterialAllocations
                .Include(a => a.Lot)
                .ThenInclude(l => l.SparePart)
                .Include(a => a.RepairPart)
                    .ThenInclude(p => p.RepairDetail)
                    .ThenInclude(d => d.RepairOrder)
                    .ThenInclude(o => o.AssignmentItem)
                        .ThenInclude(i => i!.Assignment)
                .SingleOrDefaultAsync(a => a.RepairMaterialAllocationId == id, ct);
            if (allocation is null)
            {
                failure = NotFound();
                return;
            }
            var order = allocation.RepairPart.RepairDetail.RepairOrder;
            if (isTechnician && !order.IsAssignedTo(actor.UserId))
            {
                failure = Forbid();
                return;
            }
            if (isTechnician && order.IsOverdue(DateTime.UtcNow))
            {
                failure = Conflict(RepairOrder.OverdueMessage);
                return;
            }
            if (allocation.UsedQuantity != null || order.Status is not ("IN_PROGRESS" or "PENDING_QA"))
            {
                failure = Conflict("Đã chốt tiêu hao hoặc đơn không đang sửa.");
                return;
            }
            if (input.UsedQuantity < 0 || input.UsedQuantity > allocation.Quantity)
            {
                failure = BadRequest("Số lượng thực dùng vượt số bàn giao.");
                return;
            }
            var now = DateTime.UtcNow;
            RecordMaterialUsage(allocation, input.UsedQuantity, order, now);
            var other = await db.RepairMaterialAllocations
                .Where(a => a.RepairPartId == allocation.RepairPartId && a.RepairMaterialAllocationId != id)
                .ToListAsync(ct);
            UpdateMaterialTotals(allocation.RepairPart, other.Append(allocation), now);
            await db.SaveChangesAsync(ct);
            await InventoryValuation.RecalculateCostAsync(db, order.InstrumentId, ct);
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        });
        return failure ?? Ok();
    }

    private void RecordMaterialUsage(
        RepairMaterialAllocation allocation,
        int usedQuantity,
        RepairOrder order,
        DateTime now)
    {
        var lot = allocation.Lot;
        var stock = lot.SparePart;
        var before = System.Text.Json.JsonSerializer.Serialize(new
        {
            allocation.Quantity,
            allocation.UsedQuantity,
            allocation.ReturnedQuantity,
            stock.StockQuantity,
            lot.RemainingQuantity
        });
        allocation.UsedQuantity = usedQuantity;
        allocation.ReturnedQuantity = allocation.Quantity - usedQuantity;
        allocation.Revision++;
        if (allocation.ReturnedQuantity > 0)
        {
            lot.RemainingQuantity += allocation.ReturnedQuantity;
            lot.Revision++;
            stock.StockQuantity += allocation.ReturnedQuantity;
            stock.UpdatedAt = now;
        }
        var note = $"{allocation.RepairPart.PartName}: đã nhận {allocation.Quantity}, thực dùng {allocation.UsedQuantity}, hoàn kho {allocation.ReturnedQuantity}. Thùng: {lot.ContainerName}.";
        db.BusinessAuditEntries.Add(new BusinessAuditEntry
        {
            EntityType = "RepairOrder",
            EntityId = order.RepairOrderId,
            Action = "RepairMaterialUsage",
            PerformedBy = actor.UserId ?? order.TechnicianId,
            OccurredAt = now,
            BeforeValue = before,
            AfterValue = System.Text.Json.JsonSerializer.Serialize(new
            {
                Note = LimitAuditNote(note),
                allocation.RepairMaterialAllocationId,
                allocation.RepairPartId,
                allocation.SparePartLotId,
                lot.LocationId,
                allocation.Quantity,
                allocation.UsedQuantity,
                allocation.ReturnedQuantity,
                stock.StockQuantity,
                lot.RemainingQuantity
            })
        });
    }

    private static string LimitAuditNote(string note)
    {
        return note.Length > 250 ? note[..250] + "…" : note;
    }

    private static void UpdateMaterialTotals(
        RepairPart part,
        IEnumerable<RepairMaterialAllocation> allocations,
        DateTime now)
    {
        part.Quantity = allocations.Sum(a => a.UsedQuantity ?? a.Quantity);
        part.TotalCost = allocations.Sum(a => (a.UsedQuantity ?? a.Quantity) * a.UnitCost);
        part.UnitCost = part.Quantity > 0 ? Math.Round(part.TotalCost / part.Quantity, 2) : 0;
        part.UpdatedAt = now;
    }
}
